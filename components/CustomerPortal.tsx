
import React, { useState } from 'react';
import type { Submission } from '../types';
import CustomerForm from './DonorForm';
import CustomerQuoteView from './CustomerQuoteView';
import Card from './ui/Card';

interface CustomerPortalProps {
  submissions: Submission[];
  onAddSubmission: (item: Submission) => void;
  onResponse: (submissionId: string, response: 'confirmed' | 'declined') => void;
}

const StatusBadge: React.FC<{ status: Submission['status'] }> = ({ status }) => {
    const baseClasses = "text-xs font-semibold px-2.5 py-0.5 rounded-full";
    switch (status) {
        case 'pending_review':
            return <span className={`${baseClasses} bg-yellow-100 text-yellow-800`}>Pending</span>;
        case 'quote_sent':
            return <span className={`${baseClasses} bg-blue-100 text-blue-800`}>Action Required</span>;
        case 'confirmed':
            return <span className={`${baseClasses} bg-green-100 text-green-800`}>Confirmed</span>;
        case 'declined':
            return <span className={`${baseClasses} bg-red-100 text-red-800`}>Declined</span>;
        default:
            return <span className={`${baseClasses} bg-gray-100 text-gray-800`}>Unknown</span>;
    }
};


const CustomerPortal: React.FC<CustomerPortalProps> = ({ submissions, onAddSubmission, onResponse }) => {
  const [viewingQuoteId, setViewingQuoteId] = useState<string | null>(null);

  const submissionToView = submissions.find(s => s.id === viewingQuoteId);

  const handleResponse = (submissionId: string, response: 'confirmed' | 'declined') => {
    onResponse(submissionId, response);
    // The view will update automatically as the submission status changes
  };

  const sortedSubmissions = [...submissions].sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
      <div className="lg:col-span-2">
        {submissionToView ? (
          <CustomerQuoteView submission={submissionToView} onResponse={handleResponse} />
        ) : (
          <CustomerForm onAddSubmission={onAddSubmission} />
        )}
      </div>
      <div className="lg:col-span-1 space-y-4">
        <button 
          onClick={() => setViewingQuoteId(null)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-dark hover:bg-opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-DEFAULT"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg>
            Schedule New Pickup
        </button>
        {sortedSubmissions.length > 0 && (
            <Card>
                <div className="p-4 border-b">
                    <h3 className="text-lg font-bold text-brand-dark">My Submissions</h3>
                </div>
                <ul className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
                    {sortedSubmissions.map(sub => (
                        <li 
                            key={sub.id} 
                            onClick={() => setViewingQuoteId(sub.id)}
                            className={`p-4 cursor-pointer transition-colors ${viewingQuoteId === sub.id ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                        >
                            <div className="flex justify-between items-center">
                                <div>
                                    <p className="text-sm font-semibold text-gray-800">
                                        Submitted on {new Date(sub.id).toLocaleDateString()}
                                    </p>
                                    <p className="text-xs text-gray-500">{sub.items.length} item(s)</p>
                                </div>
                                <StatusBadge status={sub.status} />
                            </div>
                        </li>
                    ))}
                </ul>
            </Card>
        )}
      </div>
    </div>
  );
};

export default CustomerPortal;
