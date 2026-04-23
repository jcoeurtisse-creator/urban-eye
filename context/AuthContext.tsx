import { createContext, useContext, useState } from 'react';

type Report = {
  id: number;
  category: string;
  description: string;
  image?: string | null;
  date: string;
};

type User = {
  email: string;
  password: string;
  name: string;
  photo?: string | null;
  reports: Report[];
};

type AuthContextType = {
  user: User | null;
  users: User[];
  login: (email: string, password: string) => boolean;
  register: (email: string, password: string, name: string) => boolean;
  logout: () => void;
  updateProfile: (name: string, photo: string | null) => void;
  addUserReport: (report: Report) => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: any) => {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);

  const login = (email: string, password: string) => {
    const found = users.find(
      (u) => u.email === email && u.password === password
    );

    if (found) {
      setUser(found);
      return true;
    }
    return false;
  };

  const register = (email: string, password: string, name: string) => {
    const exists = users.find((u) => u.email === email);
    if (exists) return false;

    const newUser: User = {
      email,
      password,
      name,
      photo: null,
      reports: [],
    };

    setUsers((prev) => [...prev, newUser]);
    setUser(newUser);
    return true;
  };

  const logout = () => setUser(null);

  const updateProfile = (name: string, photo: string | null) => {
    if (!user) return;

    const updatedUser = { ...user, name, photo };

    setUser(updatedUser);
    setUsers((prev) =>
      prev.map((u) => (u.email === user.email ? updatedUser : u))
    );
  };

  const addUserReport = (report: Report) => {
    if (!user) return;

    const updatedUser = {
      ...user,
      reports: [report, ...user.reports],
    };

    setUser(updatedUser);
    setUsers((prev) =>
      prev.map((u) => (u.email === user.email ? updatedUser : u))
    );
  };

  return (
    <AuthContext.Provider
      value={{ user, users, login, register, logout, updateProfile, addUserReport }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
};