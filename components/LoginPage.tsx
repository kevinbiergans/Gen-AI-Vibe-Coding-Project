import React, { useState } from 'react';
import Card from './ui/Card';
import Spinner from './ui/Spinner';

interface LoginPageProps {
  onLoginSuccess: () => void;
  onBack: () => void;
}

// In a real application, this would be handled much more securely,
// likely with a proper authentication service and environment variables.
const SECRET_PASSWORD = 'ff';

const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onBack }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    // Simulate a network request
    setTimeout(() => {
      if (password === SECRET_PASSWORD) {
        onLoginSuccess();
      } else {
        setError('Invalid password. Please try again.');
      }
      setIsLoading(false);
      setPassword('');
    }, 500);
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <h2 className="text-2xl sm:text-3xl font-bold text-brand-dark text-center mb-2">Operator Login</h2>
      <p className="text-center text-gray-600 mb-8">Access the Operations Dashboard.</p>
      <Card className="p-4 sm:p-6 lg:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
            <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-brand-DEFAULT focus:border-brand-DEFAULT sm:text-sm pr-10"
                />
                 <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-gray-500 hover:text-brand-dark focus:outline-none"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                >
                    {showPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                           <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074L3.707 2.293zM10 12a2 2 0 110-4 2 2 0 010 4z" clipRule="evenodd" />
                        </svg>
                    ) : (
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                          <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                        </svg>
                    )}
                </button>
            </div>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-dark focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-DEFAULT disabled:bg-gray-400 transition-colors"
            >
              {isLoading ? <Spinner /> : 'Login'}
            </button>
          </div>
           <div className="text-center">
            <button
                type="button"
                onClick={onBack}
                className="text-sm text-gray-600 hover:text-brand-dark hover:underline"
            >
                &larr; Back to Customer Portal
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default LoginPage;