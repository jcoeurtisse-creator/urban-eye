import { createContext, useContext, useState } from 'react';

type Report = {
  id: number;
  latitude: number;
  longitude: number;
  category: string;
  description: string;
  image?: string | null;
  address?: string; // ✅ AJOUT
};

type ReportContextType = {
  reports: Report[];
  addReport: (report: Report) => void;
};

const ReportContext = createContext<ReportContextType | null>(null);

export const ReportProvider = ({ children }: any) => {
  const [reports, setReports] = useState<Report[]>([]);

  const addReport = (report: Report) => {
    setReports((prev) => [...prev, report]);
  };

  return (
    <ReportContext.Provider value={{ reports, addReport }}>
      {children}
    </ReportContext.Provider>
  );
};

export const useReport = () => {
  const context = useContext(ReportContext);
  if (!context) {
    throw new Error("useReport must be used inside ReportProvider");
  }
  return context;
};