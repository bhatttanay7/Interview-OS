import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../repository/ims';
import { clearToken, HttpError, readToken, saveToken } from '../network/http';
import { useFeedback } from './FeedbackContext';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const { confirm, notify } = useFeedback();
    const [user, setUser] = useState(null);
    const [ready, setReady] = useState(false);
    const [startupError, setStartupError] = useState('');
    useEffect(() => {
        if (!readToken()) {
            setReady(true);
            return;
        }
        api.me()
            .then(({ user: currentUser }) => setUser(currentUser))
            .catch((reason) => {
            if (reason instanceof HttpError && reason.status === 401)
                clearToken();
            else
                setStartupError(reason instanceof Error ? reason.message : 'Could not restore your session.');
        })
            .finally(() => setReady(true));
    }, []);
    const signIn = useCallback(async (email, password, rememberMe) => {
        try {
            const result = await api.login(email, password);
            saveToken(result.token, rememberMe);
            setUser(result.user);
            notify('success', 'Signed in successfully.');
        }
        catch (reason) {
            notify('error', reason instanceof Error ? reason.message : 'Sign-in failed. Check your details and try again.');
            throw reason;
        }
    }, [notify]);
    const signUp = useCallback(async (name, mobileNumber, email, password) => {
        try {
            const result = await api.register(name, mobileNumber, email, password);
            saveToken(result.token, true);
            setUser(result.user);
            notify('success', 'Your account has been created.');
        }
        catch (reason) {
            notify('error', reason instanceof Error ? reason.message : 'Account creation failed. Check your details and try again.');
            throw reason;
        }
    }, [notify]);
    const registerCompany = useCallback(async (company) => {
        const result = await api.createCompany(company);
        const current = await api.me();
        setUser(current.user);
        return result.company;
    }, []);
    const deleteAccount = useCallback(async (currentPassword) => {
        await api.deleteAccount(currentPassword);
        clearToken();
        setUser(null);
    }, []);
    const signOut = useCallback(async () => {
        const accepted = await confirm({
            title: 'Sign out?',
            message: 'You will need to sign in again to access your interview workspace.',
            confirmLabel: 'Sign out',
        });
        if (!accepted)
            return;
        clearToken();
        setUser(null);
        notify('success', 'Signed out successfully.');
    }, [confirm, notify]);
    const value = useMemo(() => ({ user, ready, startupError, signIn, signUp, registerCompany, deleteAccount, signOut }), [user, ready, startupError, signIn, signUp, registerCompany, deleteAccount, signOut]);
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
    const context = useContext(AuthContext);
    if (!context)
        throw new Error('useAuth must be used within AuthProvider.');
    return context;
}
