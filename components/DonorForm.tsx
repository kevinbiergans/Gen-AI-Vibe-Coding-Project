
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { classifyFurniture } from '../services/geminiService';
import type { Submission, ClassifiedItem, Availability } from '../types';
import Card from './ui/Card';
import Spinner from './ui/Spinner';

interface CustomerFormProps {
  onAddSubmission: (item: Submission) => void;
}

const MAX_IMAGES = 10;
const furnitureCategories = ['Couch', 'Chair', 'Loveseat', 'Tables', 'Storage', 'Beds', 'Decor & Lighting', 'Office', 'Outdoor', 'Other'];


const CustomerForm: React.FC<CustomerFormProps> = ({ onAddSubmission }) => {
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [userCategories, setUserCategories] = useState<string[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [availabilitySlots, setAvailabilitySlots] = useState<Availability[]>([
    { type: 'single', startDate: '', startTime: '', endTime: '' }
  ]);
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const [suggestions, setSuggestions] = useState<{ place_id: string; display_name: string }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionsContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Debounce effect for fetching address suggestions from OpenStreetMap Nominatim
  useEffect(() => {
    if (address.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const debounceTimer = setTimeout(() => {
      const fetchSuggestions = async () => {
        try {
          const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=5`);
          if (!response.ok) {
            throw new Error('Failed to fetch suggestions');
          }
          const data = await response.json();
          setSuggestions(data);
          setShowSuggestions(true);
        } catch (err) {
          console.error('Error fetching address suggestions:', err);
          setSuggestions([]);
          setShowSuggestions(false);
        }
      };
      fetchSuggestions();
    }, 500); // 500ms debounce delay

    return () => clearTimeout(debounceTimer);
  }, [address]);

  // Effect to handle clicks outside the suggestions dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionsContainerRef.current && !suggestionsContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = [...e.target.files];
      if (images.length + filesArray.length > MAX_IMAGES) {
        setError(`You can only upload a maximum of ${MAX_IMAGES} images.`);
        return;
      }
      setError(null);
      setImages(prev => [...prev, ...filesArray]);
      setUserCategories(prev => [...prev, ...Array(filesArray.length).fill('')]);

      const newPreviews = filesArray.map(file => URL.createObjectURL(file));
      setImagePreviews(prev => [...prev, ...newPreviews]);
    }
     // Reset the input value to allow re-uploading the same file
    if(e.target) {
        e.target.value = '';
    }
  };
  
  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    setUserCategories(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => {
        const newPreviews = prev.filter((_, i) => i !== index);
        URL.revokeObjectURL(prev[index]);
        return newPreviews;
    });
  }

  const handleCategoryChange = (index: number, category: string) => {
    setUserCategories(prev => {
        const newCategories = [...prev];
        newCategories[index] = category;
        return newCategories;
    });
  };
  
  const handleAddSlot = () => {
    if (availabilitySlots.length < 5) { // Limit to 5 slots for simplicity
        setAvailabilitySlots([...availabilitySlots, { type: 'single', startDate: '', startTime: '', endTime: '' }]);
    }
  };

  const handleRemoveSlot = (index: number) => {
      setAvailabilitySlots(availabilitySlots.filter((_, i) => i !== index));
  };

  const handleSlotChange = (index: number, field: keyof Availability, value: string) => {
      const newSlots = [...availabilitySlots];
      const updatedSlot = { ...newSlots[index], [field]: value };
      
      if (field === 'type' && value === 'single') {
          delete updatedSlot.endDate;
      }
      
      newSlots[index] = updatedSlot as Availability;
      setAvailabilitySlots(newSlots);
  };


  const resetForm = useCallback(() => {
    setImages([]);
    setImagePreviews(previews => {
      previews.forEach(p => URL.revokeObjectURL(p));
      return [];
    });
    setUserCategories([]);
    setFirstName('');
    setLastName('');
    setPhone('');
    setAddress('');
    setAvailabilitySlots([{ type: 'single', startDate: '', startTime: '', endTime: '' }]);
    setNotes('');
    setError(null);
    setIsSuccess(false);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isAnySlotIncomplete = availabilitySlots.some(slot =>
        !slot.startDate || !slot.startTime || !slot.endTime || (slot.type === 'range' && !slot.endDate)
    );

    if (images.length === 0 || !firstName || !lastName || !phone || !address || isAnySlotIncomplete) {
      setError('Please fill in all required fields: photos, name, phone number, address, and at least one complete pickup availability slot.');
      return;
    }
    setError(null);
    setIsLoading(true);
    setIsSuccess(false);

    try {
      const classifications = await classifyFurniture(images, notes);
      
      const imageBase64Promises = images.map(file => {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      });
      const imageBase64s = await Promise.all(imageBase64Promises);
      
      const classifiedItems: ClassifiedItem[] = imageBase64s.map((img, index) => ({
          image: img,
          classification: classifications[index],
          userCategory: userCategories[index] || undefined,
      }));

      const newSubmission: Submission = {
        id: new Date().toISOString(),
        items: classifiedItems,
        firstName,
        lastName,
        phone,
        address,
        availability: availabilitySlots.map(slot => ({
            ...slot,
            endDate: slot.type === 'range' ? slot.endDate : undefined
        })),
        notes,
        status: 'pending_review',
      };

      onAddSubmission(newSubmission);
      setIsSuccess(true);
      setTimeout(() => {
          resetForm();
      }, 3000);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred during classification.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
        <h2 className="text-3xl font-bold text-brand-dark text-center mb-2">Schedule a Pickup</h2>
        <p className="text-center text-gray-600 mb-8">Upload photos of your furniture and we'll handle the rest.</p>
        <Card className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
            <div>
                <label htmlFor="images" className="block text-sm font-medium text-gray-700 mb-2">Furniture Photos (up to 10)</label>
                <div className="mt-1 flex flex-col items-center justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
                    <div className="flex flex-col sm:flex-row gap-4">
                         <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isLoading}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-3 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-dark hover:bg-opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-DEFAULT"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z" clipRule="evenodd" /></svg>
                            Select Photos
                        </button>
                        <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            disabled={isLoading}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-DEFAULT"
                        >
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" /></svg>
                            Take a Picture
                        </button>
                    </div>
                    <input ref={fileInputRef} id="file-upload" name="file-upload" type="file" multiple accept="image/*" className="sr-only" onChange={handleImageChange} disabled={isLoading} />
                    <input ref={cameraInputRef} id="camera-upload" name="camera-upload" type="file" accept="image/*" capture="environment" className="sr-only" onChange={handleImageChange} disabled={isLoading} />
                    <p className="text-center text-xs text-gray-500 mt-4">or drag and drop photos here</p>
                </div>
                 {imagePreviews.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                        {imagePreviews.map((preview, index) => (
                            <div key={index} className="relative group space-y-2">
                                <img src={preview} alt={`preview ${index}`} className="h-28 w-full object-cover rounded-md" />
                                <button type="button" onClick={() => removeImage(index)} className="absolute top-0 right-0 mt-1 mr-1 bg-red-500 text-white rounded-full h-5 w-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity">&times;</button>
                                <div>
                                    <label htmlFor={`category-select-${index}`} className="sr-only">Category</label>
                                    <select
                                        id={`category-select-${index}`}
                                        value={userCategories[index]}
                                        onChange={(e) => handleCategoryChange(index, e.target.value)}
                                        className="mt-1 block w-full pl-3 pr-10 py-2 text-xs border-gray-300 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT rounded-md"
                                    >
                                        <option value="">Select a Category...</option>
                                        {furnitureCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                    </select>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div>
                <label htmlFor="notes" className="block text-sm font-medium text-gray-700">Optional Notes <span className="font-normal text-gray-500">(Please specify details regarding damage, pickup floor level, or other specific instructions)</span></label>
                <textarea id="notes" value={notes} onChange={e => setNotes(e.target.value)} rows={3} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm" placeholder="e.g., 'Scratches on left leg', 'Located on 3rd floor, no elevator'"></textarea>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                 <div>
                    <label htmlFor="firstName" className="block text-sm font-medium text-gray-700">First Name</label>
                    <input type="text" id="firstName" value={firstName} onChange={e => setFirstName(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm" />
                </div>
                <div>
                    <label htmlFor="lastName" className="block text-sm font-medium text-gray-700">Last Name</label>
                    <input type="text" id="lastName" value={lastName} onChange={e => setLastName(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm" />
                </div>
            </div>

            <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700">Phone Number</label>
                <input type="tel" id="phone" value={phone} onChange={e => setPhone(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm" placeholder="(123) 456-7890" />
            </div>

            <div ref={suggestionsContainerRef}>
              <label htmlFor="address" className="block text-sm font-medium text-gray-700">Pickup Address</label>
              <div className="relative">
                <input
                  type="text"
                  id="address"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length > 0) setShowSuggestions(true);
                  }}
                  required
                  autoComplete="off"
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <ul className="absolute z-10 w-full bg-white border border-gray-300 rounded-md mt-1 shadow-lg max-h-60 overflow-auto">
                    {suggestions.map((suggestion) => (
                      <li
                        key={suggestion.place_id}
                        className="px-4 py-2 cursor-pointer hover:bg-gray-100 text-sm"
                        onClick={() => {
                          setAddress(suggestion.display_name);
                          setSuggestions([]);
                          setShowSuggestions(false);
                        }}
                      >
                        {suggestion.display_name}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-gray-700">Pickup Availability</label>
                <div className="mt-2 space-y-4">
                    {availabilitySlots.map((slot, index) => (
                        <div key={index} className="space-y-4 p-4 border rounded-md bg-gray-50 relative group">
                             {availabilitySlots.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => handleRemoveSlot(index)}
                                    className="absolute top-2 right-2 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                                    aria-label="Remove availability slot"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" /></svg>
                                </button>
                            )}
                            <div className="flex items-center gap-4">
                                <div className="flex items-center">
                                    <input id={`single-day-${index}`} name={`availability-type-${index}`} type="radio" checked={slot.type === 'single'} onChange={() => handleSlotChange(index, 'type', 'single')} className="h-4 w-4 text-brand-DEFAULT border-gray-300 focus:ring-brand-DEFAULT" />
                                    <label htmlFor={`single-day-${index}`} className="ml-2 block text-sm font-medium text-gray-700">Single Day</label>
                                </div>
                                <div className="flex items-center">
                                    <input id={`date-range-${index}`} name={`availability-type-${index}`} type="radio" checked={slot.type === 'range'} onChange={() => handleSlotChange(index, 'type', 'range')} className="h-4 w-4 text-brand-DEFAULT border-gray-300 focus:ring-brand-DEFAULT" />
                                    <label htmlFor={`date-range-${index}`} className="ml-2 block text-sm font-medium text-gray-700">Date Range</label>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor={`start-date-${index}`} className="text-xs text-gray-600">{slot.type === 'range' ? 'Start Date' : 'Date'}</label>
                                    <input type="date" id={`start-date-${index}`} value={slot.startDate} onChange={e => handleSlotChange(index, 'startDate', e.target.value)} className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm sm:text-sm" required/>
                                </div>
                                {slot.type === 'range' && (
                                    <div>
                                        <label htmlFor={`end-date-${index}`} className="text-xs text-gray-600">End Date</label>
                                        <input type="date" id={`end-date-${index}`} value={slot.endDate || ''} onChange={e => handleSlotChange(index, 'endDate', e.target.value)} min={slot.startDate} className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm sm:text-sm" required/>
                                    </div>
                                )}
                                <div>
                                    <label htmlFor={`start-time-${index}`} className="text-xs text-gray-600">Start Time</label>
                                    <input type="time" id={`start-time-${index}`} value={slot.startTime} onChange={e => handleSlotChange(index, 'startTime', e.target.value)} className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm sm:text-sm" required/>
                                </div>
                                <div>
                                    <label htmlFor={`end-time-${index}`} className="text-xs text-gray-600">End Time</label>
                                    <input type="time" id={`end-time-${index}`} value={slot.endTime} onChange={e => handleSlotChange(index, 'endTime', e.target.value)} min={slot.startTime} className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm sm:text-sm" required/>
                                </div>
                            </div>
                        </div>
                    ))}
                    <button
                        type="button"
                        onClick={handleAddSlot}
                        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-dark focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-DEFAULT hover:bg-opacity-90 disabled:bg-gray-400 transition-colors"
                        disabled={availabilitySlots.length >= 5}
                    >
                        + Add Additional Availability
                    </button>
                </div>
            </div>
            
            {error && <p className="text-red-500 text-sm">{error}</p>}
            
            {isSuccess && <p className="text-green-600 text-sm bg-green-50 p-3 rounded-md">Success! Your submission has been received. You can schedule another pickup or check the status of your submissions.</p>}

            <div>
            <button type="submit" disabled={isLoading} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:bg-gray-400 transition-colors">
                {isLoading ? <Spinner /> : 'Analyze & Submit'}
            </button>
            </div>
        </form>
        </Card>
    </div>
  );
};

export default CustomerForm;
