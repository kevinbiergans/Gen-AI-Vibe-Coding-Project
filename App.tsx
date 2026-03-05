
import React, { useState } from 'react';
import type { AppView, Submission, CorrectionLogEntry, AIClassification, OptimizedRoute, Availability, ClassifiedItem } from './types';
import CustomerPortal from './components/CustomerPortal';
import OpsDashboard from './components/OpsDashboard';
import LoginPage from './components/LoginPage';
import TransitionRoadmap from './components/TransitionRoadmap';
import { planRoute } from './services/routeService';

// Mock data with addresses in the South Bend, IN area
const MOCK_SUBMISSIONS: Submission[] = [
    {
        id: 'demo-confirmed-1',
        firstName: 'Sarah',
        lastName: 'Miller',
        phone: '(574) 555-0199',
        address: '1234 N Eddy St, South Bend, IN 46617',
        status: 'confirmed',
        notes: 'Third floor apartment, elevator is available. There is a scratch on the back of the sofa.',
        availability: [
            { type: 'single', startDate: '2025-12-05', startTime: '09:00', endTime: '12:00' }
        ],
        items: [
            {
                image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
                classification: {
                    category: 'Couch',
                    subtype: 'sofa',
                    confidence: 0.98,
                    condition_hint: 'Good (minor flaws)',
                    handling_flag: ['two-person']
                },
                isEdited: false
            },
            {
                image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
                classification: {
                    category: 'Chair',
                    subtype: 'armchair',
                    confidence: 0.92,
                    condition_hint: 'Like-new',
                    handling_flag: []
                },
                isEdited: false
            }
        ],
        quotedPrice: 135.00,
        assignedPickupSlot: {
            type: 'single',
            startDate: '2025-12-05',
            startTime: '10:00',
            endTime: '10:20'
        }
    }
];


const Header: React.FC<{
    view: AppView | 'login';
    setView: (view: AppView | 'login') => void;
}> = ({ view, setView }) => {
    const navItemClasses = "cursor-pointer px-3 py-2 rounded-md text-sm font-medium transition-colors";
    const buttonClasses = "bg-blue-600 text-white hover:bg-blue-700";
    const secondaryClasses = "text-gray-600 hover:bg-gray-100";

    return (
         <header className="bg-brand-light border-b-2 border-gray-200 mb-8">
            <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    <div className="flex items-center cursor-pointer" onClick={() => setView('customer')}>
                        <svg className="h-10 w-10 text-brand-DEFAULT mr-2" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                           <path fillRule="evenodd" d="M18.333 2H5.667C3.642 2 2 3.59 2 5.556v8.888C2 16.41 3.642 18 5.667 18H7v2.667c0 .586.477 1.053 1.067 1.025l.4-.025H10c.552 0 1-.448 1-1V18h2v2.722c0 .553.448 1 1 1h1.333c.553 0 1-.448 1-1V18h1.333c2.025 0 3.667-1.59 3.667-3.556V5.556C22 3.59 20.358 2 18.333 2zM20 14.444C20 15.3 19.261 16 18.333 16H5.667C4.739 16 4 15.3 4 14.444V10h16v4.444zM4 8V5.556C4 4.7 4.739 4 5.667 4h12.666C19.261 4 20 4.7 20 5.556V8H4z" clipRule="evenodd"/>
                            <text x="8.5" y="13" fill="#FBF9F6" fontSize="3.5" fontFamily="serif" fontWeight="bold" textAnchor="middle">F</text>
                            <text x="15.5" y="13" fill="#FBF9F6" fontSize="3.5" fontFamily="serif" fontWeight="bold" textAnchor="middle">F</text>
                        </svg>
                        <span className="text-brand-DEFAULT text-xl font-bold">Furnish Forward</span>
                    </div>
                    <div className="flex items-center space-x-2">
                       <button onClick={() => setView('customer')} className={`${navItemClasses} ${view === 'customer' ? buttonClasses : secondaryClasses}`}>
                         Customer Portal
                       </button>
                        <button onClick={() => setView('login')} className={`${navItemClasses} ${view === 'ops' ? buttonClasses : secondaryClasses}`}>
                         Operator Login
                       </button>
                       <button onClick={() => setView('roadmap')} className={`${navItemClasses} ${view === 'roadmap' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-900'}`}>
                         Roadmap
                       </button>
                    </div>
                </div>
            </nav>
        </header>
    );
};


const App: React.FC = () => {
    const [view, setView] = useState<AppView | 'login'>('customer');
    const [submissions, setSubmissions] = useState<Submission[]>(MOCK_SUBMISSIONS);
    const [corrections, setCorrections] = useState<CorrectionLogEntry[]>([]);
    const [routeDraft, setRouteDraft] = useState<Submission[]>([]);
    const [optimizedRoute, setOptimizedRoute] = useState<OptimizedRoute | null>(null);
    const [inventory, setInventory] = useState<ClassifiedItem[]>([]);
    const [isPlanningRoute, setIsPlanningRoute] = useState(false);
    const [routeError, setRouteError] = useState<string | null>(null);
    const [customerSubmissionIds, setCustomerSubmissionIds] = useState<string[]>([]);

    const handleAddSubmission = (item: Submission) => {
        setSubmissions(prev => [item, ...prev]);
        setCustomerSubmissionIds(prev => [...prev, item.id]);
    };

    const handleCorrect = (submissionId: string, itemIndex: number, correctedClassification: AIClassification) => {
        let originalClassification: AIClassification | undefined;
        let image: string | undefined;

        const updatedSubmissions = submissions.map(sub => {
            if (sub.id === submissionId) {
                const itemToUpdate = sub.items[itemIndex];
                originalClassification = itemToUpdate.classification;
                image = itemToUpdate.image;

                const updatedItems = [...sub.items];
                updatedItems[itemIndex] = { ...itemToUpdate, classification: correctedClassification, isEdited: true, };
                return { ...sub, items: updatedItems };
            }
            return sub;
        });
        setSubmissions(updatedSubmissions);

        if (originalClassification && image) {
            const newLogEntry: CorrectionLogEntry = { timestamp: new Date().toISOString(), image, originalClassification, correctedClassification };
            setCorrections(prev => [newLogEntry, ...prev]);
        }
    };

    const handleUpdateManualPrice = (submissionId: string, newPrice: number | null) => {
        setSubmissions(prevSubmissions =>
            prevSubmissions.map(sub =>
                sub.id === submissionId ? { ...sub, manualPrice: newPrice === null ? undefined : newPrice } : sub
            )
        );
    };

    const handleUpdateItemPrice = (submissionId: string, itemIndex: number, price: number | null) => {
        setSubmissions(prev => prev.map(sub => {
            if (sub.id === submissionId) {
                const newItems = [...sub.items];
                newItems[itemIndex] = { ...newItems[itemIndex], manualPrice: price === null ? undefined : price };
                return { ...sub, items: newItems };
            }
            return sub;
        }));
    };

    const handleSendQuote = (submissionId: string, price: number, slot: Availability) => {
        setSubmissions(prev => prev.map(sub =>
            sub.id === submissionId
                ? { ...sub, status: 'quote_sent', quotedPrice: price, assignedPickupSlot: slot }
                : sub
        ));
    };

    const handleCustomerResponse = (submissionId: string, response: 'confirmed' | 'declined') => {
        setSubmissions(prev => prev.map(sub =>
            sub.id === submissionId
                ? { ...sub, status: response }
                : sub
        ));
    };
    
    const handleToggleRouteDraft = (submissionId: string) => {
        setRouteDraft(prevDraft => {
            const isInDraft = prevDraft.some(sub => sub.id === submissionId);
            if (isInDraft) {
                return prevDraft.filter(sub => sub.id !== submissionId);
            } else {
                const submissionToAdd = submissions.find(sub => sub.id === submissionId);
                if (submissionToAdd && submissionToAdd.status === 'confirmed') {
                    return [...prevDraft, submissionToAdd];
                }
                return prevDraft;
            }
        });
    };

    const handleClearRouteDraft = () => {
        setRouteDraft([]);
    };

    const handlePlanRoute = async () => {
        if (routeDraft.length < 1) {
            setRouteError("Please select at least 1 stop for a route.");
            setTimeout(() => setRouteError(null), 3000);
            return;
        }
        setIsPlanningRoute(true);
        setRouteError(null);
        try {
            const position = await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 });
            });
            const startLocation = { lat: position.coords.latitude, lon: position.coords.longitude };

            const latestRouteDraft = routeDraft.map(draftSub => submissions.find(sub => sub.id === draftSub.id)).filter((sub): sub is Submission => sub !== undefined);
            const result = await planRoute(latestRouteDraft, startLocation);
            setOptimizedRoute(result);
        } catch (error: any) {
             if (error.code && error.message) { setRouteError(`Geolocation Error: ${error.message}. Please enable location services.`); }
             else { setRouteError(error instanceof Error ? error.message : "An unknown error occurred."); }
            console.error(error);
        } finally {
            setIsPlanningRoute(false);
        }
    };

    const handleCompleteRoute = () => {
        if (!optimizedRoute) return;

        const newInventoryItems: ClassifiedItem[] = [];
        const submissionIds = optimizedRoute.stops.map(s => s.id);

        // Logic to extract free/resalable items
        // Free items are usually 'New', 'Like-new', 'Good (minor flaws)'
        const resalableConditions = ['New', 'Like-new', 'Good (minor flaws)'];

        submissions.forEach(sub => {
            if (submissionIds.includes(sub.id)) {
                sub.items.forEach(item => {
                    if (resalableConditions.includes(item.classification.condition_hint)) {
                        newInventoryItems.push(item);
                    }
                });
            }
        });

        // Add to inventory
        setInventory(prev => [...prev, ...newInventoryItems]);

        // Update submission status to 'completed'
        setSubmissions(prev => prev.map(sub => 
            submissionIds.includes(sub.id) ? { ...sub, status: 'completed' } : sub
        ));

        // Cleanup
        setRouteDraft([]);
        setOptimizedRoute(null);
    };

    const handleCloseRouteModal = () => {
        setOptimizedRoute(null);
    };

    const handleLoginSuccess = () => {
        setView('ops');
    };

    const handleLogout = () => {
        setCustomerSubmissionIds([]);
        setView('customer');
    };

    const renderContent = () => {
        switch(view) {
            case 'customer': {
                const customerSubmissions = submissions.filter(s => customerSubmissionIds.includes(s.id));
                return <CustomerPortal
                    submissions={customerSubmissions}
                    onAddSubmission={handleAddSubmission}
                    onResponse={handleCustomerResponse}
                />;
            }
            case 'ops':
                return <OpsDashboard
                    submissions={submissions}
                    corrections={corrections}
                    routeDraft={routeDraft}
                    inventory={inventory}
                    onCorrect={handleCorrect}
                    onUpdateManualPrice={handleUpdateManualPrice}
                    onUpdateItemPrice={handleUpdateItemPrice}
                    onToggleRouteDraft={handleToggleRouteDraft}
                    onClearRouteDraft={handleClearRouteDraft}
                    onPlanRoute={handlePlanRoute}
                    onCompleteRoute={handleCompleteRoute}
                    isPlanningRoute={isPlanningRoute}
                    routeError={routeError}
                    optimizedRoute={optimizedRoute}
                    onCloseRouteModal={handleCloseRouteModal}
                    onLogout={handleLogout}
                    onSendQuote={handleSendQuote}
                />;
            case 'roadmap':
                return <TransitionRoadmap />;
            case 'login':
                return <LoginPage onLoginSuccess={handleLoginSuccess} onBack={() => setView('customer')} />;
            default: {
                 const customerSubmissions = submissions.filter(s => customerSubmissionIds.includes(s.id));
                 return <CustomerPortal
                    submissions={customerSubmissions}
                    onAddSubmission={handleAddSubmission}
                    onResponse={handleCustomerResponse}
                />;
            }
        }
    };

    return (
        <div className="min-h-screen bg-brand-light font-sans">
            <Header view={view} setView={setView} />
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {renderContent()}
            </main>
             <footer className="text-center py-4 mt-8 text-gray-500 text-xs sm:text-sm">
                <p>2025 Furnish Forward. Making furniture redistribution seamless.</p>
            </footer>
        </div>
    );
};

export default App;