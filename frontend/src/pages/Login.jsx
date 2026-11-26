import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { setToken } from '@/api/httpClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8787';

const ERROR_MESSAGES = {
  not_registered: "Your Google account isn't registered as an employee. Contact your admin to be added.",
  auth_failed: 'Something went wrong signing in with Google. Please try again.',
};

export default function Login() {
  const [error, setError] = useState('');
  const { checkUserAuth } = useAuth();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const errorCode = params.get('error');

    if (token) {
      setToken(token);
      checkUserAuth().then(() => {
        window.location.href = import.meta.env.BASE_URL;
      });
      return;
    }
    if (errorCode) {
      setError(ERROR_MESSAGES[errorCode] || 'Sign-in failed. Please try again.');
    }
  }, [checkUserAuth]);

  const handleGoogleSignIn = () => {
    window.location.href = `${API_BASE_URL}/api/auth/google/start`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 via-white to-indigo-50/30">
      <Card className="w-full max-w-sm border-0 shadow-xl">
        <CardHeader className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
            <Clock className="w-6 h-6 text-white" />
          </div>
          <CardTitle className="text-xl font-bold">Sign in to ChronoFlow</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <p className="text-sm text-red-600 text-center">{error}</p>}
          <Button onClick={handleGoogleSignIn} className="w-full gap-2">
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.48a5.54 5.54 0 0 1-2.4 3.64v3.02h3.88c2.27-2.09 3.56-5.17 3.56-8.85z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.2 7.2 0 0 1-10.7-3.78H1.4v3.1A12 12 0 0 0 12 24z"/>
              <path fill="#FBBC05" d="M5.36 14.32a7.2 7.2 0 0 1 0-4.64V6.58H1.4a12 12 0 0 0 0 10.84z"/>
              <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.58 1.79l3.44-3.44A12 12 0 0 0 1.4 6.58l3.96 3.1A7.18 7.18 0 0 1 12 4.75z"/>
            </svg>
            Continue with Google
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
