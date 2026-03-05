
import React, { useState, useEffect } from 'react';
import type { Submission, ProjectRequirement, AIClassification, CorrectionLogEntry, Availability, ProjectDashboardStats } from '../types';
import Card from './ui/Card';
import Spinner from './ui/Spinner';

interface OpsDashboardProps {
  submissions: Submission[];
  corrections: CorrectionLogEntry[];
  activeProjects: Submission[];
  inventory: ProjectRequirement[];
  onCorrect: (submissionId: string, itemIndex: number, correctedClassification: AIClassification) => void;
  onUpdateManualPrice: (submissionId: string, newPrice: number | null) => void;
  onUpdateItemPrice: (submissionId: string, itemIndex: number, price: number | null) => void;
  onToggleProjectDraft: (submissionId: string) => void;
  onClearProjectDraft: () => void;
  onCompleteProject: (submissionId: string) => void;
  onLogout: () => void;
  onSendQuote: (submissionId: string, price: number, slot: Availability) => void;
}

const formatConfirmedTime = (slot: Availability) => {
    const dateObj = new Date(slot.startDate + 'T00:00:00');
    const dateStr = dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    
    const formatTime = (timeStr: string) => {
        if (!timeStr) return '';
        const [hour, minute] = timeStr.split(':');
        const h = parseInt(hour, 10);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const formattedHour = h % 12 === 0 ? 12 : h % 12;
        return `${formattedHour}:${minute} ${ampm}`;
    };

    return `${dateStr} @ ${formatTime(slot.startTime)}`;
};

const generateTimeOptions = (start: string, end: string) => {
    const options = [];
    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);
    
    const endTotal = endH * 60 + endM;
    let currentTotal = startH * 60 + startM;

    while (currentTotal < endTotal) {
        const h = Math.floor(currentTotal / 60);
        const m = currentTotal % 60;
        const timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
        
        const ampm = h >= 12 ? 'PM' : 'AM';
        const displayH = h % 12 === 0 ? 12 : h % 12;
        const label = `${displayH}:${m.toString().padStart(2, '0')} ${ampm}`;
        
        options.push({ value: timeStr, label });
        currentTotal += 10;
    }
    return options;
};

const addMinutes = (time: string, minutes: number) => {
    const [h, m] = time.split(':').map(Number);
    const d = new Date();
    d.setHours(h);
    d.setMinutes(m + minutes);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const RequirementCorrectionModal: React.FC<{
    requirement: ProjectRequirement,
    onSave: (correctedClassification: AIClassification) => void,
    onCancel: () => void
}> = ({ requirement, onSave, onCancel }) => {
    const [category, setCategory] = React.useState(requirement.classification.category);
    const [subtype, setSubtype] = React.useState(requirement.classification.subtype);
    const [complexity, setComplexity] = React.useState(requirement.classification.complexity_hint);
    const complexityOptions = ['Simple', 'Moderate', 'Complex', 'Enterprise'];

    const handleSave = () => {
        onSave({
            ...requirement.classification,
            category,
            subtype,
            complexity_hint: complexity as any,
        });
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-md p-6">
                <h3 className="text-xl font-bold mb-4 text-brand-dark">Correct Requirement</h3>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Category</label>
                        <input type="text" value={category} onChange={e => setCategory(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Subtype/Feature</label>
                        <input type="text" value={subtype} onChange={e => setSubtype(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Complexity</label>
                        <select value={complexity} onChange={e => setComplexity(e.target.value as any)} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm rounded-md">
                            {complexityOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                    </div>
                </div>
                <div className="mt-6 flex justify-end space-x-3">
                    <button onClick={onCancel} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200">Cancel</button>
                    <button onClick={handleSave} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700">Save Correction</button>
                </div>
            </Card>
        </div>
    );
};

const ProjectQuoteModal: React.FC<{
    submission: Submission,
    onSend: (hours: number, slot: Availability) => void,
    onCancel: () => void
}> = ({ submission, onSend, onCancel }) => {
    const totalEstimatedHours = submission.requirements.reduce((acc, req) => acc + (req.estimatedHours || 0), 0);
    const [manualHours, setManualHours] = useState<string>(String(totalEstimatedHours));
    
    const [selectedSlot, setSelectedSlot] = useState<Availability | null>(submission.availability[0] || null);
    const [refinedDate, setRefinedDate] = useState<string>('');
    const [refinedTime, setRefinedTime] = useState<string>('');

    useEffect(() => {
        if (selectedSlot) {
            setRefinedDate(selectedSlot.startDate);
            setRefinedTime(selectedSlot.startTime);
        }
    }, [selectedSlot]);
    
    const handleSend = () => {
        if(selectedSlot && refinedDate && refinedTime){
            const finalSlot: Availability = {
                type: 'single',
                startDate: refinedDate,
                startTime: refinedTime,
                endTime: addMinutes(refinedTime, 60) // 1 hour kickoff meeting
            };
            onSend(parseFloat(manualHours) || totalEstimatedHours, finalSlot);
        }
    };

    const formatAvailability = (avail: Availability): string => {
        const formatDate = (dateStr: string) => new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        const formatTime = (timeStr: string) => {
            if (!timeStr) return '';
            const [hour, minute] = timeStr.split(':');
            const h = parseInt(hour, 10);
            const ampm = h >= 12 ? 'PM' : 'AM';
            const formattedHour = h % 12 === 0 ? 12 : h % 12;
            return `${formattedHour}:${minute} ${ampm}`;
        };

        const timePart = `${formatTime(avail.startTime)} - ${formatTime(avail.endTime)}`;
        if (avail.type === 'single') {
            return `${formatDate(avail.startDate)} (${timePart})`;
        } else if (avail.endDate) {
            return `${formatDate(avail.startDate)} to ${formatDate(avail.endDate)} (${timePart})`;
        }
        return '';
    };

    const timeOptions = selectedSlot ? generateTimeOptions(selectedSlot.startTime, selectedSlot.endTime) : [];

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
                <h3 className="text-xl font-bold mb-4 text-brand-dark">Send Quote & Schedule Kickoff</h3>
                <div className="space-y-4">
                    <div>
                        <p className="text-sm font-medium text-gray-700">Client: <span className="font-normal">{submission.firstName} {submission.lastName}</span></p>
                        <p className="text-sm font-medium text-gray-700">Email: <span className="font-normal">{submission.email}</span></p>
                        <p className="text-sm font-medium text-gray-700">Company: <span className="font-normal">{submission.company || 'N/A'}</span></p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-md">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Total Estimated Hours:</label>
                        <input 
                            type="number" 
                            value={manualHours} 
                            onChange={e => setManualHours(e.target.value)}
                            className="text-2xl font-bold text-orange-600 bg-transparent border-b border-orange-200 focus:outline-none w-full"
                        />
                    </div>
                    
                    <div className="border-t pt-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">1. Select Kickoff Availability Window</label>
                        <div className="space-y-2 max-h-32 overflow-y-auto border p-2 rounded-md mb-4">
                            {submission.availability.map((avail, index) => (
                                <div key={index} className="flex items-center">
                                    <input
                                        id={`avail-${index}`}
                                        name="availability"
                                        type="radio"
                                        checked={selectedSlot === avail}
                                        onChange={() => setSelectedSlot(avail)}
                                        className="h-4 w-4 text-brand-DEFAULT border-gray-300 focus:ring-brand-DEFAULT"
                                    />
                                    <label htmlFor={`avail-${index}`} className="ml-3 block text-sm text-gray-800 cursor-pointer">
                                        {formatAvailability(avail)}
                                    </label>
                                </div>
                            ))}
                        </div>
                    </div>

                    {selectedSlot && (
                        <div className="border-t pt-4 bg-blue-50 -mx-6 px-6 pb-4">
                            <h4 className="text-sm font-bold text-brand-dark mb-3 mt-2">2. Finalize Kickoff Time</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Meeting Date</label>
                                    <input 
                                        type="date" 
                                        value={refinedDate}
                                        min={selectedSlot.startDate}
                                        max={selectedSlot.type === 'range' ? selectedSlot.endDate : selectedSlot.startDate}
                                        onChange={(e) => setRefinedDate(e.target.value)}
                                        className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm sm:text-sm focus:ring-brand-DEFAULT focus:border-brand-DEFAULT"
                                        readOnly={selectedSlot.type === 'single'}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Meeting Time</label>
                                    <select 
                                        value={refinedTime} 
                                        onChange={(e) => setRefinedTime(e.target.value)}
                                        className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm sm:text-sm focus:ring-brand-DEFAULT focus:border-brand-DEFAULT"
                                    >
                                        {timeOptions.map((opt) => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
                <div className="mt-6 flex justify-end space-x-3">
                    <button onClick={onCancel} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200">Cancel</button>
                    <button onClick={handleSend} disabled={!selectedSlot || !refinedDate || !refinedTime} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:bg-gray-400">Send Quote</button>
                </div>
            </Card>
        </div>
    );
};

const RouteDraftPanel: React.FC<{
    draft: Submission[];
    isPlanning: boolean;
    error: string | null;
    onToggle: (submissionId: string) => void;
    onClear: () => void;
    onPlan: () => void;
}> = ({ draft, isPlanning, error, onToggle, onClear, onPlan }) => {
    return (
        <Card className="w-full shadow-lg border">
            <div className="p-4">
                 <div className="flex justify-between items-center mb-3">
                    <h3 className="text-lg font-bold text-brand-dark">Route Draft ({draft.length})</h3>
                    {draft.length > 0 && <button onClick={onClear} className="text-xs text-gray-500 hover:text-red-600 font-semibold">Clear All</button>}
                </div>
                <ul className="space-y-2 max-h-40 overflow-y-auto pr-2">
                    {draft.map(sub => (
                        <li key={sub.id} className="text-sm flex justify-between items-center bg-gray-50 p-2 rounded-md">
                            <div className="truncate">
                                <p className="font-semibold truncate">{sub.firstName} {sub.lastName}</p>
                                <p className="text-gray-600 truncate">{sub.address}</p>
                            </div>
                            <button onClick={() => onToggle(sub.id)} className="text-red-500 hover:text-red-700 text-lg font-bold flex-shrink-0 ml-2">&times;</button>
                        </li>
                    ))}
                </ul>
            </div>
            <div className="p-4 border-t bg-gray-50 rounded-b-xl">
                 {error && <p className="text-red-500 text-xs text-center mb-2">{error}</p>}
                <button
                    onClick={onPlan}
                    className="w-full bg-brand-dark text-white py-2 px-4 rounded-md transition-colors text-sm font-semibold hover:bg-opacity-90 disabled:bg-gray-400 flex items-center justify-center"
                    disabled={draft.length === 0 || isPlanning}
                >
                    {isPlanning ? <Spinner /> : 'Plan Route'}
                </button>
            </div>
        </Card>
    );
};

const RouteResultModal: React.FC<{ route: OptimizedRoute; onClose: () => void; onComplete: () => void; }> = ({ route, onClose, onComplete }) => {
    const [expandedStopId, setExpandedStopId] = React.useState<string | null>(null);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-4xl relative max-h-[90vh] flex flex-col">
                 <button onClick={onClose} className="absolute top-3 right-3 text-gray-400 hover:text-gray-700 text-2xl z-10">&times;</button>
                 <div className="p-6">
                    <h2 className="text-2xl font-bold text-brand-dark mb-4">Optimized Route Plan</h2>
                 </div>
                 <div className="flex-grow overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-6 px-6">
                    {/* Left Column: Stops and Stats */}
                    <div className="flex flex-col gap-6">
                        <ol className="list-decimal list-inside space-y-3">
                            {route.stops.map((stop, index) => {
                                const addressParts = stop.address.split(',');
                                const addressLine1 = addressParts[0];
                                const addressLine2 = addressParts.slice(1).join(',').trim();

                                return (
                                    <li 
                                        key={stop.id} 
                                        className="p-3 bg-gray-50 rounded-md cursor-pointer transition-colors hover:bg-gray-100"
                                        onClick={() => setExpandedStopId(expandedStopId === stop.id ? null : stop.id)}
                                    >
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <span className="font-bold text-brand-dark">Stop {index + 1}: {stop.firstName} {stop.lastName}</span>
                                                <p className="text-sm text-gray-600 pl-5">{addressLine1}</p>
                                                {addressLine2 && <p className="text-sm text-gray-600 pl-5">{addressLine2}</p>}
                                                <p className="text-sm text-gray-600 pl-5">{stop.phone}</p>
                                                {stop.assignedPickupSlot && (
                                                    <p className="text-sm font-bold text-green-700 pl-5 mt-1">
                                                        Pickup: {formatConfirmedTime(stop.assignedPickupSlot)}
                                                    </p>
                                                )}
                                                <div className="text-xs text-gray-500 pl-5 mt-1 flex items-center gap-2">
                                                    {stop.freeItemCount > 0 && (
                                                        <span className="bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full font-medium">
                                                            {stop.freeItemCount} Free
                                                        </span>
                                                    )}
                                                    {stop.chargeableItemCount > 0 && (
                                                        <span className="bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full font-medium">
                                                            {stop.chargeableItemCount} Chargeable
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <span className="text-xs font-bold text-brand-dark bg-gray-200 px-2 py-1 rounded-full whitespace-nowrap ml-2">
                                                {stop.itemCount} {stop.itemCount === 1 ? 'item' : 'items'}
                                            </span>
                                        </div>
                                        {expandedStopId === stop.id && (
                                            <div className="mt-4 pt-3 border-t border-gray-200">
                                                <h4 className="text-xs font-semibold text-gray-600 mb-2 pl-1">Items for this stop:</h4>
                                                <div className="flex gap-3 overflow-x-auto pb-2 pl-1">
                                                    {stop.items.map((item, itemIndex) => {
                                                        const itemPriceDetails = calculateItemPrice(item);
                                                        return (
                                                            <div key={itemIndex} className="relative flex-shrink-0 w-28 text-center bg-white p-1 border rounded-md">
                                                                {itemPriceDetails && (
                                                                    <span className="absolute top-0 right-0 bg-orange-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-bl-md rounded-tr-md z-10">
                                                                        ${itemPriceDetails.total.toFixed(2)}
                                                                    </span>
                                                                )}
                                                                <img src={item.image} alt={item.classification.subtype} className="h-20 w-full object-contain rounded-md" />
                                                                <p className="text-xs mt-1 truncate font-semibold text-brand-dark capitalize">{item.classification.subtype}</p>
                                                                <p className="text-xs text-gray-500 truncate">{item.classification.condition_hint}</p>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                         <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center border-t pt-4">
                            <div>
                                <p className="text-sm text-gray-500">Travel Time</p>
                                <p className="text-xl font-bold text-brand-dark">{route.travelTimeMinutes.toFixed(0)} mins</p>
                            </div>
                             <div>
                                <p className="text-sm text-gray-500">Service Time</p>
                                <p className="text-xl font-bold text-brand-dark">{route.serviceTimeMinutes.toFixed(0)} mins</p>
                                <p className="text-xs text-gray-400">({route.stops.length} stops)</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">Total Distance</p>
                                <p className="text-xl font-bold text-brand-dark">{route.totalDistanceMiles.toFixed(1)} miles</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="text-center bg-gray-100 p-3 rounded-lg">
                                <p className="text-sm font-semibold text-gray-600">Total Estimated Duration</p>
                                <p className="text-2xl font-bold text-brand-DEFAULT">{route.totalDurationMinutes.toFixed(0)} mins</p>
                            </div>
                            <div className="text-center bg-green-50 p-3 rounded-lg">
                                <p className="text-sm font-semibold text-green-800">Total Estimated Revenue</p>
                                <p className="text-2xl font-bold text-green-700">${route.totalRevenue.toFixed(2)}</p>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Map */}
                    <div className="w-full h-96 lg:h-full rounded-lg overflow-hidden">
                       {route.routeGeometry && <RouteMap route={route} />}
                    </div>
                 </div>
                 <div className="p-4 bg-gray-50 rounded-b-xl flex justify-end gap-3 mt-6 border-t">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Close</button>
                    <button onClick={onComplete} className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 shadow-sm flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                        Complete Route & Restock Inventory
                    </button>
                </div>
            </Card>
        </div>
    );
};

const PriceTooltip: React.FC<{ breakdown: PriceBreakdown, manualPrice?: number }> = ({ breakdown, manualPrice }) => {
    const isManualOverride = manualPrice !== undefined && manualPrice !== null;
    const total = isManualOverride ? manualPrice : breakdown.total;

    return (
        <div className="absolute z-10 w-64 p-3 bg-white border rounded-lg shadow-xl text-sm right-0 mt-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none text-left">
            <p className="font-bold mb-2 border-b pb-1 text-gray-800">Price Breakdown</p>
            <div className="space-y-1 text-gray-700">
                {isManualOverride ? (
                    <div className="flex justify-between">
                        <span className="truncate pr-2">Manual Quote</span>
                        <span className="font-medium">${total.toFixed(2)}</span>
                    </div>
                ) : (
                    <>
                        {breakdown.itemFees.map((item, i) => (
                            <div key={`item-${i}`} className="flex justify-between">
                                <span className="truncate pr-2 capitalize">{item.description}</span>
                                <span className="font-medium">${item.price.toFixed(2)}</span>
                            </div>
                        ))}
                        {breakdown.surcharges.length > 0 && <div className="pt-1 border-t mt-1"></div>}
                        {breakdown.surcharges.map((charge, i) => (
                             <div key={`surcharge-${i}`} className="flex justify-between">
                                <span className="truncate pr-2">{charge.description}</span>
                                <span className="font-medium">${charge.price.toFixed(2)}</span>
                            </div>
                        ))}
                    </>
                )}
            </div>
            <div className="flex justify-between font-bold mt-2 border-t pt-1 text-gray-900">
                <span>Total:</span>
                <span>${total.toFixed(2)}</span>
            </div>
        </div>
    );
};

type StatusTab = 'pending_review' | 'quote_sent' | 'confirmed' | 'inventory';


const SubmissionCard: React.FC<{
    submission: Submission,
    isRouteDraft: boolean,
    onPriceEditStart: (sub: Submission) => void,
    onPriceEditSave: (subId: string, value: string) => void,
    onPriceEditCancel: () => void,
    isEditingPrice: boolean,
    editingPriceValue: string,
    setEditingPriceValue: (value: string) => void,
    onImageClick: (img: string) => void,
    onItemEdit: (sub: Submission, itemIndex: number) => void,
    onToggleRouteDraft: (subId: string) => void,
    onQuote: (sub: Submission) => void,
    onUpdateItemPrice: (subId: string, itemIndex: number, price: number | null) => void;
}> = (props) => {
    const { submission, isRouteDraft, onPriceEditStart, onPriceEditSave, onPriceEditCancel, isEditingPrice, editingPriceValue, setEditingPriceValue, onImageClick, onItemEdit, onToggleRouteDraft, onQuote, onUpdateItemPrice } = props;

    const [editingItemPriceIndex, setEditingItemPriceIndex] = useState<number | null>(null);
    const [editingItemPriceValue, setEditingItemPriceValue] = useState<string>('');

    const priceBreakdown = calculatePickupPrice(submission);
    const effectivePriceBreakdown = priceBreakdown || { itemFees: [], surcharges: [], total: 0 };
    const displayPrice = submission.manualPrice ?? effectivePriceBreakdown.total;

    const getConfidenceColor = (confidence: number) => {
        if (confidence > 0.9) return 'text-green-600';
        if (confidence > 0.7) return 'text-yellow-600';
        return 'text-red-600';
    };

    const getConditionBadgeColor = (condition: string) => {
        switch (condition) {
            case 'New': case 'Like-new': return 'bg-green-100 text-green-800';
            case 'Good (minor flaws)': return 'bg-blue-100 text-blue-800';
            case 'Fair (visible wear)': return 'bg-yellow-100 text-yellow-800';
            case 'Poor (damaged)': return 'bg-red-100 text-red-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const isChargeable = (condition: AIClassification['condition_hint']) => {
        return ['Fair (visible wear)', 'Poor (damaged)', 'Unknown'].includes(condition);
    };

    const handleItemPriceSave = (index: number) => {
        const val = parseFloat(editingItemPriceValue);
        if (!isNaN(val) && val >= 0) {
            onUpdateItemPrice(submission.id, index, val);
        } else if (editingItemPriceValue.trim() === '') {
             onUpdateItemPrice(submission.id, index, null);
        }
        setEditingItemPriceIndex(null);
        setEditingItemPriceValue('');
    };

    const renderFooter = () => {
        switch (submission.status) {
            case 'pending_review':
                return (
                    <button onClick={() => onQuote(submission)} className="w-full py-2 px-4 rounded-md transition-colors text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700">
                        Create Quote
                    </button>
                );
            case 'quote_sent':
                return (
                    <div className="text-center text-sm font-semibold text-gray-600 py-2 px-4 bg-gray-100 rounded-md">
                        Awaiting Customer Confirmation
                    </div>
                );
            case 'confirmed':
                return (
                    <button onClick={() => onToggleRouteDraft(submission.id)} className={`w-full py-2 px-4 rounded-md transition-colors text-sm font-semibold ${isRouteDraft ? 'bg-green-600 text-white' : 'bg-brand-dark text-white hover:bg-opacity-90'}`}>
                        {isRouteDraft ? 'Added to Draft ✓' : 'Add to Route Draft'}
                    </button>
                );
             case 'declined':
                return <div className="text-center text-sm font-semibold text-red-600 py-2 px-4 bg-red-50 rounded-md">Customer Declined</div>;
            case 'completed':
                return <div className="text-center text-sm font-semibold text-green-600 py-2 px-4 bg-green-50 rounded-md">Pickup Completed</div>;
            default:
                return null;
        }
    }

    return (
        <Card className="flex flex-col">
            <div className="p-4 border-b bg-gray-50">
                <div className="flex justify-between items-start">
                    <div>
                        <h3 className="font-bold text-brand-dark">{submission.firstName} {submission.lastName}</h3>
                        <p className="text-sm text-gray-600">{submission.address}</p>
                        <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" /></svg>
                            {submission.phone}
                        </p>
                        {submission.status === 'confirmed' && submission.assignedPickupSlot && (
                            <div className="mt-2 bg-green-100 border border-green-200 rounded px-2 py-1 inline-flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-700" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                                </svg>
                                <span className="text-sm font-bold text-green-800">
                                    {formatConfirmedTime(submission.assignedPickupSlot)}
                                </span>
                            </div>
                        )}
                    </div>
                    <div className="relative group text-right flex-shrink-0 ml-2">
                        {submission.status !== 'completed' && (
                            <div className="cursor-pointer" onClick={() => { if (priceBreakdown || submission.manualPrice !== undefined) { onPriceEditStart(submission); } }}>
                                {isEditingPrice ? (
                                    <input type="text" inputMode="decimal" value={editingPriceValue} onChange={(e) => setEditingPriceValue(e.target.value)} onBlur={() => onPriceEditSave(submission.id, editingPriceValue)} onKeyDown={(e) => { if (e.key === 'Enter') onPriceEditSave(submission.id, editingPriceValue); if (e.key === 'Escape') onPriceEditCancel(); }} className="w-24 text-right text-lg font-bold text-orange-600 bg-white border border-brand-DEFAULT rounded-md px-1" autoFocus />
                                ) : (
                                    (priceBreakdown || submission.manualPrice !== undefined) && (
                                        <>
                                            <div className="flex items-center justify-end">
                                                <p className="text-lg font-bold text-orange-600">${displayPrice.toFixed(2)}</p>
                                                {submission.manualPrice !== undefined && ( <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 ml-1 text-gray-500" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg> )}
                                            </div>
                                            <p className="text-xs text-gray-500">Pickup Fee</p>
                                        </>
                                    )
                                )}
                            </div>
                        )}
                        {!isEditingPrice && priceBreakdown && submission.status !== 'completed' && <PriceTooltip breakdown={effectivePriceBreakdown} manualPrice={submission.manualPrice} />}
                    </div>
                </div>
                {submission.notes && <p className="text-sm mt-2 text-gray-500 italic">Notes: "{submission.notes}"</p>}
            </div>
            <div className="p-4 flex-grow space-y-4">
                {submission.items.map((item, index) => {
                     const itemPriceDetails = calculateItemPrice(item);
                     return (
                        <div key={index} className="flex gap-3">
                            <img src={item.image} alt={`Item ${index + 1}`} className="h-24 w-24 object-contain rounded-md bg-white border flex-shrink-0 cursor-pointer" onClick={() => onImageClick(item.image)} />
                            <div className="flex-1">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h4 className="text-md font-bold text-brand-dark capitalize leading-tight flex items-center gap-2">{item.classification.category}: <span className="font-normal">{item.classification.subtype}</span> {item.isEdited && <span className="text-xs bg-purple-100 text-purple-800 font-semibold px-2 py-0.5 rounded-full">Edited</span>}</h4>
                                    </div>
                                    <p className={`font-bold text-md ${getConfidenceColor(item.classification.confidence)}`}>{(item.classification.confidence * 100).toFixed(0)}%</p>
                                </div>
                                {item.userCategory && (<p className="text-xs text-gray-600 font-semibold mt-1">Customer classified as: <span className="font-bold text-brand-dark">{item.userCategory}</span></p>)}
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded ${getConditionBadgeColor(item.classification.condition_hint)}`}>{item.classification.condition_hint}</span>
                                    {isChargeable(item.classification.condition_hint) ? (<span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-orange-100 text-orange-800">Chargeable</span>) : (<span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-teal-100 text-teal-800">Free Pickup</span>)}
                                    {item.classification.handling_flag.map(flag => (<span key={flag} className="text-xs bg-gray-200 text-gray-800 px-2 py-1 rounded-full">{flag}</span>))}
                                    
                                    {/* Editable Item Price Badge */}
                                    {submission.status !== 'completed' && (
                                        <div className="ml-auto flex items-center gap-2">
                                            {editingItemPriceIndex === index ? (
                                                <input 
                                                    type="text" 
                                                    inputMode="decimal"
                                                    value={editingItemPriceValue} 
                                                    onChange={(e) => setEditingItemPriceValue(e.target.value)} 
                                                    onBlur={() => handleItemPriceSave(index)} 
                                                    onKeyDown={(e) => { if (e.key === 'Enter') handleItemPriceSave(index); if (e.key === 'Escape') setEditingItemPriceIndex(null); }} 
                                                    className="w-16 text-right text-xs font-bold text-orange-600 bg-white border border-brand-DEFAULT rounded px-1 py-0.5" 
                                                    autoFocus 
                                                    placeholder="Price"
                                                />
                                            ) : (
                                                <button 
                                                    onClick={() => { setEditingItemPriceIndex(index); setEditingItemPriceValue(itemPriceDetails ? itemPriceDetails.total.toFixed(2) : '0.00'); }} 
                                                    className={`text-xs font-bold px-2 py-1 rounded border transition-colors ${item.manualPrice !== undefined ? 'bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-200' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'}`}
                                                    title="Click to edit item price"
                                                >
                                                    {itemPriceDetails ? `$${itemPriceDetails.total.toFixed(2)}` : '$0.00'}
                                                    {item.manualPrice !== undefined && <span className="ml-1 text-[10px] text-orange-600">✎</span>}
                                                </button>
                                            )}
                                            <button onClick={() => onItemEdit(submission, index)} className="text-xs text-blue-600 hover:underline font-semibold">Edit Info</button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="p-4 mt-auto border-t">
                {renderFooter()}
            </div>
        </Card>
    );
};


const OpsDashboard: React.FC<OpsDashboardProps> = (props) => {
    const { submissions, corrections, routeDraft, optimizedRoute, inventory, isPlanningRoute, routeError, onCorrect, onUpdateManualPrice, onUpdateItemPrice, onToggleRouteDraft, onClearRouteDraft, onPlanRoute, onCompleteRoute, onCloseRouteModal, onLogout, onSendQuote } = props;
    
    const [activeTab, setActiveTab] = useState<StatusTab>('pending_review');
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [editingItem, setEditingItem] = useState<{ submissionId: string; itemIndex: number; item: ClassifiedItem } | null>(null);
    const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
    const [editingPriceValue, setEditingPriceValue] = useState<string>('');
    const [quotingSubmission, setQuotingSubmission] = useState<Submission | null>(null);

    const pendingSubmissions = React.useMemo(() => submissions.filter(s => s.status === 'pending_review').sort((a, b) => new Date(a.id).getTime() - new Date(b.id).getTime()), [submissions]);
    const quoteSentSubmissions = React.useMemo(() => submissions.filter(s => s.status === 'quote_sent').sort((a, b) => new Date(a.id).getTime() - new Date(b.id).getTime()), [submissions]);
    const confirmedSubmissions = React.useMemo(() => submissions.filter(s => s.status === 'confirmed').sort((a, b) => new Date(a.id).getTime() - new Date(b.id).getTime()), [submissions]);

    // Group inventory items by category
    const inventoryByCategory = React.useMemo(() => {
        const grouped: Record<string, ClassifiedItem[]> = {};
        inventory.forEach(item => {
            const cat = item.classification.category;
            if (!grouped[cat]) grouped[cat] = [];
            grouped[cat].push(item);
        });
        return grouped;
    }, [inventory]);

    const handleSaveCorrection = (correctedClassification: AIClassification) => {
        if (editingItem) {
            onCorrect(editingItem.submissionId, editingItem.itemIndex, correctedClassification);
            setEditingItem(null);
        }
    };
    
    const handleSavePrice = (submissionId: string, value: string) => {
        const newPrice = value === '' ? null : parseFloat(value);
        if (newPrice !== null && (isNaN(newPrice) || newPrice < 0)) {
            // Invalid input, just cancel edit
        } else {
            onUpdateManualPrice(submissionId, newPrice);
        }
        setEditingPriceId(null);
        setEditingPriceValue('');
    };

    const tabSubmissions: Record<StatusTab, Submission[]> = {
        pending_review: pendingSubmissions,
        quote_sent: quoteSentSubmissions,
        confirmed: confirmedSubmissions,
        inventory: [], // Inventory is handled separately
    };
    
    const TabButton: React.FC<{ tab: StatusTab; label: string; count?: number }> = ({ tab, label, count }) => {
        const isActive = activeTab === tab;
        return (
            <button
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${isActive ? 'text-brand-dark border-brand-dark' : 'text-gray-500 border-transparent hover:text-brand-dark hover:border-gray-300'}`}
            >
                {label} {count !== undefined && <span className={`ml-1 px-2 py-0.5 rounded-full text-xs ${isActive ? 'bg-brand-dark text-white' : 'bg-gray-200 text-gray-700'}`}>{count}</span>}
            </button>
        );
    };

    return (
        <div className="w-full max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-brand-dark">Operations Dashboard</h2>
                    <p className="text-gray-500 mt-1">Review submissions, send quotes, and plan pickup routes.</p>
                </div>
                <div className="flex-shrink-0"><button onClick={onLogout} className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-white bg-brand-dark border border-transparent rounded-md hover:bg-opacity-90 transition-colors">Logout</button></div>
            </div>
            
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-4 overflow-x-auto" aria-label="Tabs">
                    <TabButton tab="pending_review" label="Pending Review" count={pendingSubmissions.length} />
                    <TabButton tab="quote_sent" label="Awaiting Confirmation" count={quoteSentSubmissions.length} />
                    <TabButton tab="confirmed" label="Confirmed Pickups" count={confirmedSubmissions.length} />
                    <TabButton tab="inventory" label="Resale Inventory" count={inventory.length} />
                </nav>
            </div>

            <div className="mt-6">
                {activeTab === 'inventory' ? (
                     <div className="space-y-8">
                         {inventory.length === 0 ? (
                            <div className="text-center py-12">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                </svg>
                                <h3 className="text-xl font-semibold text-gray-700">Inventory is empty</h3>
                                <p className="text-gray-500 mt-2">Complete pickup routes to populate the resale inventory.</p>
                            </div>
                         ) : (
                             Object.entries(inventoryByCategory).map(([category, items]: [string, ClassifiedItem[]]) => (
                                 <div key={category}>
                                     <h3 className="text-lg font-bold text-brand-dark border-b pb-2 mb-4 flex justify-between items-center">
                                        {category}
                                        <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded-full">{items.length} items</span>
                                     </h3>
                                     <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                         {items.map((item, idx) => (
                                             <div key={idx} className="bg-white rounded-lg shadow-sm border overflow-hidden hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelectedImage(item.image)}>
                                                 <img src={item.image} alt={item.classification.subtype} className="h-32 w-full object-cover" />
                                                 <div className="p-2">
                                                     <p className="text-sm font-semibold text-brand-dark truncate capitalize">{item.classification.subtype}</p>
                                                     <div className="flex flex-wrap gap-1 mt-1">
                                                        <span className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{item.classification.condition_hint}</span>
                                                     </div>
                                                 </div>
                                             </div>
                                         ))}
                                     </div>
                                 </div>
                             ))
                         )}
                     </div>
                ) : activeTab === 'confirmed' ? (
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                        <div className="xl:col-span-2">
                             <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                 {tabSubmissions[activeTab].map(submission => (
                                    <SubmissionCard key={submission.id} submission={submission} isRouteDraft={routeDraft.some(d => d.id === submission.id)} onPriceEditStart={(sub) => { setEditingPriceId(sub.id); setEditingPriceValue(String((sub.manualPrice ?? calculatePickupPrice(sub)?.total ?? 0).toFixed(2))); }} onPriceEditSave={handleSavePrice} onPriceEditCancel={() => setEditingPriceId(null)} isEditingPrice={editingPriceId === submission.id} editingPriceValue={editingPriceValue} setEditingPriceValue={setEditingPriceValue} onImageClick={setSelectedImage} onItemEdit={(sub, index) => setEditingItem({ submissionId: sub.id, itemIndex: index, item: sub.items[index] })} onToggleRouteDraft={onToggleRouteDraft} onQuote={setQuotingSubmission} onUpdateItemPrice={onUpdateItemPrice} />
                                 ))}
                            </div>
                        </div>
                        <div className="xl:col-span-1">
                            <RouteDraftPanel draft={routeDraft.filter(d => confirmedSubmissions.some(c => c.id === d.id))} isPlanning={isPlanningRoute} error={routeError} onToggle={onToggleRouteDraft} onClear={onClearRouteDraft} onPlan={onPlanRoute} />
                        </div>
                    </div>
                ) : (
                     <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                         {tabSubmissions[activeTab].map(submission => (
                            <SubmissionCard key={submission.id} submission={submission} isRouteDraft={routeDraft.some(d => d.id === submission.id)} onPriceEditStart={(sub) => { setEditingPriceId(sub.id); setEditingPriceValue(String((sub.manualPrice ?? calculatePickupPrice(sub)?.total ?? 0).toFixed(2))); }} onPriceEditSave={handleSavePrice} onPriceEditCancel={() => setEditingPriceId(null)} isEditingPrice={editingPriceId === submission.id} editingPriceValue={editingPriceValue} setEditingPriceValue={setEditingPriceValue} onImageClick={setSelectedImage} onItemEdit={(sub, index) => setEditingItem({ submissionId: sub.id, itemIndex: index, item: sub.items[index] })} onToggleRouteDraft={onToggleRouteDraft} onQuote={setQuotingSubmission} onUpdateItemPrice={onUpdateItemPrice} />
                         ))}
                    </div>
                )}
                 {activeTab !== 'inventory' && tabSubmissions[activeTab].length === 0 && (
                     <div className="text-center py-12">
                        <h3 className="text-xl font-semibold text-gray-700">No submissions in this category</h3>
                        <p className="text-gray-500 mt-2">Check other tabs or wait for new submissions.</p>
                    </div>
                 )}
            </div>

            {quotingSubmission && (
                <QuoteModal
                    submission={quotingSubmission}
                    onSend={(price, slot) => {
                        onSendQuote(quotingSubmission.id, price, slot);
                        setQuotingSubmission(null);
                    }}
                    onCancel={() => setQuotingSubmission(null)}
                />
            )}
            
            {editingItem && (
                <CorrectionModal item={editingItem.item} onSave={handleSaveCorrection} onCancel={() => setEditingItem(null)} />
            )}
            {optimizedRoute && (
                <RouteResultModal route={optimizedRoute} onClose={onCloseRouteModal} onComplete={onCompleteRoute} />
            )}
            {selectedImage && (
                <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4" onClick={() => setSelectedImage(null)}>
                    <div className="relative max-w-4xl max-h-[90vh]">
                         <button className="absolute -top-2 -right-2 sm:top-2 sm:right-2 text-white bg-black bg-opacity-50 rounded-full h-8 w-8 flex items-center justify-center z-10" onClick={() => setSelectedImage(null)}>&times;</button>
                        <img src={selectedImage} alt="Enlarged view" className="object-contain max-w-full max-h-[90vh] rounded-lg" />
                    </div>
                </div>
            )}
        </div>
    );
};

export default OpsDashboard;