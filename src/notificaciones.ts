import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';

export interface Notificacion {
  id_notificacion: number;
  id_usuario: number;
  titulo: string;
  detalle: string;
  leida: boolean;
  creado_en: string;
}

/**
 * Envía y guarda una notificación para 1 o varios usuarios.
 * Opcionalmente excluye al remitente (ej. en chats o foros).
 */
export async function notificarUsuarios(
  destinatarios: number | number[],
  titulo: string,
  detalle: string,
  excluirUsuarioId?: number
): Promise<boolean> {
  const lista = (Array.isArray(destinatarios) ? destinatarios : [destinatarios])
    .filter((id) => Number.isInteger(id) && id !== excluirUsuarioId);

  const unicos = Array.from(new Set(lista));
  if (unicos.length === 0) return true;

  const { error } = await supabase.rpc('enviar_notificacion', {
    p_destinatarios: unicos,
    p_titulo: titulo,
    p_detalle: detalle,
  });

  if (error) {
    console.error('Error enviando notificación:', error.message);
    return false;
  }
  return true;
}

/**
 * Hook para mantener sincronizada la bandeja de notificaciones
 * y el contador de no leídas en tiempo real.
 */
export function useNotificaciones(idUsuario?: number | null) {
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    if (!idUsuario) {
      setNotificaciones([]);
      return;
    }
    setCargando(true);
    const { data, error } = await supabase
      .from('notificaciones')
      .select('id_notificacion, id_usuario, titulo, detalle, leida, creado_en')
      .eq('id_usuario', idUsuario)
      .order('creado_en', { ascending: false })
      .limit(50);

    if (!error && data) {
      setNotificaciones(data as Notificacion[]);
    }
    setCargando(false);
  }, [idUsuario]);

  const marcarComoLeida = useCallback(async (idNotificacion: number) => {
    setNotificaciones((prev) =>
      prev.map((n) => (n.id_notificacion === idNotificacion ? { ...n, leida: true } : n))
    );
    await supabase
      .from('notificaciones')
      .update({ leida: true })
      .eq('id_notificacion', idNotificacion);
  }, []);

  const marcarTodasComoLeidas = useCallback(async () => {
    if (!idUsuario) return;
    setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));
    await supabase
      .from('notificaciones')
      .update({ leida: true })
      .eq('id_usuario', idUsuario)
      .eq('leida', false);
  }, [idUsuario]);

  useEffect(() => {
    cargar();
    if (!idUsuario) return;

    const canal = supabase
      .channel(`notificaciones-usuario-${idUsuario}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notificaciones',
          filter: `id_usuario=eq.${idUsuario}`,
        },
        () => {
          cargar();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [idUsuario, cargar]);

  const noLeidas = notificaciones.filter((n) => !n.leida).length;
  const tieneSinLeer = noLeidas > 0;

  return {
    notificaciones,
    noLeidas,
    tieneSinLeer,
    cargando,
    recargar: cargar,
    marcarComoLeida,
    marcarTodasComoLeidas,
  };
}