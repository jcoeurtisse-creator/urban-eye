import { createContext, useContext, useEffect, useState } from 'react';
import { notifyNearbyUsers, notifyUser } from '../lib/notifications';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

export type Report = {
  id?: number;
  title?: string | null;
  latitude: number;
  longitude: number;
  category: string;
  description: string;
  image_url?: string | null;
  image_urls?: string[] | null;
  video_url?: string | null;
  audio_url?: string | null;
  status: string;
  user_id: string;
  created_at?: string;
};

type ReportContextType = {
  reports: Report[];
  myReports: Report[];
  addReport: (reportData: any) => Promise<void>;
  updateReportStatus: (reportId: number, newStatus: string, ownerId: string) => Promise<void>;
  refreshReports: () => Promise<void>;
  getVotes: (reportId: number) => Promise<{ confirm: number; contest: number; myVote: string | null }>;
  castVote: (reportId: number, vote: 'confirm' | 'contest') => Promise<void>;
  getGravityVotes: (reportId: number) => Promise<{ average: number; count: number; myRating: number }>;
  castGravityVote: (reportId: number, rating: number) => Promise<void>;
  deleteReport: (reportId: number) => Promise<void>;
  isLoading: boolean;
};
const ReportContext = createContext<ReportContextType | null>(null);

export const ReportProvider = ({ children }: any) => {
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  const myReports = reports.filter((r) => r.user_id === user?.id);

  const fetchReports = async () => {
    try {
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      if (data) {
        const formatted = data.map((r: any) => ({
          ...r,
          image_urls: r.image_url ? r.image_url.split(',').filter(Boolean) : []
        }));
        setReports(formatted);
      }
    } catch (e) {
      console.error('Erreur chargement Supabase:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchReports();
  }, [user]);

  const refreshReports = async () => { await fetchReports(); };

  const uploadMedia = async (uri: string, folder: string) => {
    try {
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
      const filePath = `${folder}/${fileName}`;
      const formData = new FormData();
      formData.append('file', {
        uri, name: fileName,
        type: folder === 'images' ? 'image/jpeg' : folder === 'videos' ? 'video/mp4' : 'audio/m4a',
      } as any);
      const { error: uploadError } = await supabase.storage
        .from('reports_media')
        .upload(filePath, formData);
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('reports_media').getPublicUrl(filePath);
      return data.publicUrl;
    } catch (e) {
      console.error(`Erreur upload ${folder}:`, e);
      return null;
    }
  };

  const addReport = async (reportData: any) => {
    if (!user) return;
    setIsLoading(true);
    try {
      let finalImageUrl = null, finalVideoUrl = null, finalAudioUrl = null;
      if (reportData.images && reportData.images.length > 0) {
        const uploadPromises = reportData.images.map((uri: string) => uploadMedia(uri, 'images'));
        const uploadedUrls = await Promise.all(uploadPromises);
        const validUrls = uploadedUrls.filter(Boolean);
        if (validUrls.length > 0) {
          finalImageUrl = validUrls.join(',');
        }
      } else if (reportData.image) {
        finalImageUrl = await uploadMedia(reportData.image, 'images');
      }

      if (reportData.video) finalVideoUrl = await uploadMedia(reportData.video, 'videos');
      if (reportData.audio) finalAudioUrl = await uploadMedia(reportData.audio, 'audios');

      const insertPayload: any = {
        latitude: reportData.latitude,
        longitude: reportData.longitude,
        category: reportData.category,
        description: reportData.description,
        image_url: finalImageUrl,
        video_url: finalVideoUrl,
        audio_url: finalAudioUrl,
        user_id: user.id,
        status: 'En attente',
      };
      if (reportData.title) {
        insertPayload.title = reportData.title;
      }

      let { data, error } = await supabase
        .from('reports')
        .insert([insertPayload])
        .select();

      if (error && reportData.title) {
        // Fallback si la colonne title n'existe pas encore en DB
        delete insertPayload.title;
        const fallbackRes = await supabase
          .from('reports')
          .insert([insertPayload])
          .select();
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (error) throw error;
      if (data) {
        const newReport = {
          ...data[0],
          title: reportData.title || data[0].title || null,
          image_urls: data[0].image_url ? data[0].image_url.split(',').filter(Boolean) : []
        };
        setReports((prev) => [newReport, ...prev]);

        // Notifier les utilisateurs proches (rayon 2km) — uniquement Premium/Admin
        // On le lance en arrière-plan sans bloquer
        notifyNearbyUsers(
          newReport.id,
          newReport.title || newReport.category,
          newReport.latitude,
          newReport.longitude,
          2,
          user.id
        ).catch(console.error);
      }
    } catch (e) {
      console.error('Erreur addReport:', e);
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  // Appelé depuis le dashboard admin
  const updateReportStatus = async (
    reportId: number,
    newStatus: string,
    ownerId: string
  ) => {
    const { error } = await supabase
      .from('reports')
      .update({ status: newStatus })
      .eq('id', reportId);

    if (error) throw error;

    await fetchReports();

    // Notifier le propriétaire du signalement
    const statusMessages: Record<string, string> = {
      'En cours':   'Votre signalement est pris en charge. 🚧',
      'Résolu':     'Votre signalement a été résolu. ✅',
      'Rejeté':     'Votre signalement a été rejeté. ❌',
      'En attente': 'Votre signalement est en attente de traitement.',
    };

    await notifyUser(
      ownerId,
      `Statut mis à jour : ${newStatus}`,
      statusMessages[newStatus] ?? `Nouveau statut : ${newStatus}`,
      newStatus === 'Résolu' ? 'validated' : newStatus === 'Rejeté' ? 'rejected' : 'status_changed',
      reportId
    );
  };
  const getVotes = async (reportId: number) => {
  const { data, error } = await supabase
    .from('votes')
    .select('vote, user_id')
    .eq('report_id', reportId);

  if (error) {
    console.error('Erreur récupération votes:', error);
    return { confirm: 0, contest: 0, myVote: null };
  }

  const confirm = data.filter(v => v.vote === 'confirm').length;
  const contest = data.filter(v => v.vote === 'contest').length;
  const myVote = data.find(v => v.user_id === user?.id)?.vote ?? null;

  return { confirm, contest, myVote };
};

const castVote = async (reportId: number, vote: 'confirm' | 'contest') => {
  if (!user) return;

  const { data: existing } = await supabase
    .from('votes')
    .select('id, vote')
    .eq('report_id', reportId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (existing) {
    if (existing.vote === vote) {
      // Même vote → on le retire (toggle off)
      await supabase.from('votes').delete().eq('id', existing.id);
    } else {
      // Vote différent → on le met à jour
      await supabase.from('votes').update({ vote }).eq('id', existing.id);
    }
  } else {
    // Pas encore voté → on crée
    await supabase.from('votes').insert({
      report_id: reportId,
      user_id: user.id,
      vote,
    });
  }
};

const getGravityVotes = async (reportId: number) => {
  const { data, error } = await supabase
    .from('votes')
    .select('vote, user_id')
    .eq('report_id', reportId);

  if (error || !data) {
    return { average: 0, count: 0, myRating: 0 };
  }

  const gravityVotes = data.filter(v => v.vote && v.vote.startsWith('gravity_'));
  const count = gravityVotes.length;
  if (count === 0) {
    return { average: 0, count: 0, myRating: 0 };
  }

  const totalSum = gravityVotes.reduce((sum, v) => {
    const rating = parseInt(v.vote.replace('gravity_', ''), 10);
    return sum + (isNaN(rating) ? 0 : rating);
  }, 0);

  const average = totalSum / count;
  const myVoteObj = gravityVotes.find(v => v.user_id === user?.id);
  const myRating = myVoteObj ? parseInt(myVoteObj.vote.replace('gravity_', ''), 10) : 0;

  return { average, count, myRating };
};

const castGravityVote = async (reportId: number, rating: number) => {
  if (!user) return;
  const voteString = `gravity_${rating}`;

  const { data: existingList } = await supabase
    .from('votes')
    .select('id, vote')
    .eq('report_id', reportId)
    .eq('user_id', user.id);

  const existingGravity = existingList?.find(v => v.vote && v.vote.startsWith('gravity_'));

  if (existingGravity) {
    if (existingGravity.vote === voteString) {
      await supabase.from('votes').delete().eq('id', existingGravity.id);
    } else {
      await supabase.from('votes').update({ vote: voteString }).eq('id', existingGravity.id);
    }
  } else {
    await supabase.from('votes').insert({
      report_id: reportId,
      user_id: user.id,
      vote: voteString,
    });
  }
};

const deleteReport = async (reportId: number) => {
  if (!user) return;
  try {
    const { error } = await supabase
      .from('reports')
      .delete()
      .eq('id', reportId);
    if (error) throw error;
    setReports((prev) => prev.filter((r) => r.id !== reportId));
  } catch (e) {
    console.error('Erreur deleteReport:', e);
    throw e;
  }
};

  return (
   <ReportContext.Provider value={{
  reports, myReports, addReport,
  updateReportStatus, refreshReports,
  getVotes, castVote, getGravityVotes, castGravityVote, deleteReport,
  isLoading,
}}>
      {children}
    </ReportContext.Provider>
  );
};

export const useReport = () => {
  const context = useContext(ReportContext);
  if (!context) throw new Error('useReport must be used inside ReportProvider');
  return context;
};
