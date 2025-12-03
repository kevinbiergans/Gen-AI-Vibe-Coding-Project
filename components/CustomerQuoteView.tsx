import React from 'react';
import type { Submission, Availability } from '../types';
import Card from './ui/Card';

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

const CustomerQuoteView: React.FC<{
  submission: Submission;
  onResponse: (submissionId: string, response: 'confirmed' | 'declined') => void;
}> = ({ submission, onResponse }) => {

    const renderContent = () => {
        switch (submission.status) {
            case 'quote_sent':
                return (
                    <>
                        <p className="text-center text-gray-600 mb-8">Please review your pickup quote below. The price is based on the condition of your items.</p>
                        <Card className="p-6 sm:p-8 space-y-6">
                            <div>
                                <h3 className="text-lg font-semibold text-gray-800 border-b pb-2 mb-4">Your Items for Pickup</h3>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                                    {submission.items.map((item, index) => (
                                        <div key={index} className="space-y-1 text-center">
                                            <img src={item.image} alt={item.classification.subtype} className="h-28 w-full object-cover rounded-md border" />
                                            <p className="text-sm font-medium text-brand-dark capitalize truncate">{item.classification.subtype}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-orange-50 p-4 rounded-lg text-center">
                                    <p className="text-sm font-semibold text-orange-800">Quoted Pickup Fee</p>
                                    <p className="text-3xl font-bold text-orange-700">${submission.quotedPrice?.toFixed(2)}</p>
                                </div>
                                <div className="bg-blue-50 p-4 rounded-lg text-center">
                                    <p className="text-sm font-semibold text-blue-800">Assigned Pickup Time</p>
                                    <p className="text-lg font-bold text-blue-700">{submission.assignedPickupSlot ? formatAvailability(submission.assignedPickupSlot) : 'Not Assigned'}</p>
                                </div>
                            </div>
                            
                            <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t">
                                <button
                                    onClick={() => onResponse(submission.id, 'confirmed')}
                                    className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                                >
                                    Accept & Confirm Pickup
                                </button>
                                <button
                                     onClick={() => onResponse(submission.id, 'declined')}
                                     className="w-full flex justify-center py-3 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-DEFAULT"
                                >
                                    Decline Offer
                                </button>
                            </div>
                        </Card>
                    </>
                );
            case 'confirmed':
                return (
                     <Card className="p-8 text-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-green-500" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <h2 className="text-2xl font-bold text-brand-dark mt-4">Pickup Confirmed!</h2>
                        <p className="text-gray-600 mt-2">Thank you! Your pickup is scheduled for:</p>
                        <p className="text-lg font-bold text-brand-DEFAULT mt-1">{submission.assignedPickupSlot ? formatAvailability(submission.assignedPickupSlot) : 'N/A'}</p>
                        <p className="text-gray-600 mt-4">We will see you then. You can now close this page.</p>
                    </Card>
                );
            case 'declined':
                 return (
                     <Card className="p-8 text-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <h2 className="text-2xl font-bold text-brand-dark mt-4">Offer Declined</h2>
                        <p className="text-gray-600 mt-2">You have declined the pickup offer. If this was a mistake, please contact our support team. You can now close this page.</p>
                    </Card>
                 );
            default:
                return null;
        }
    };


    return (
        <div className="w-full max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold text-brand-dark text-center mb-2">Your Pickup Status</h2>
            {renderContent()}
        </div>
    );
};

export default CustomerQuoteView;
