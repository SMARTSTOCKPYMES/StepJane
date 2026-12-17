import React, { useState } from 'react';
import { Bell, Download, MessageCircle, Send, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { ChatMessage, NotificationItem } from '../types/stepjane';

interface SupportAndNotificationsProps {
  notifications: NotificationItem[];
  onMarkAllRead: (ids: string[]) => void;
  supportMessages: ChatMessage[];
  onSendSupportMessage: (text: string) => Promise<void>;
}

export const SupportAndNotifications: React.FC<SupportAndNotificationsProps> = ({
  notifications,
  onMarkAllRead,
  supportMessages,
  onSendSupportMessage,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [msgText, setMsgText] = useState('');
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const enableBrowserPush = async () => {
    if (typeof Notification === 'undefined') {
      setPushStatus('Alertas activadas dentro de la app.');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushStatus(
      perm === 'granted'
        ? 'Notificaciones push en tiempo real activadas.'
        : 'Alertas activadas dentro de la app.'
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    await onSendSupportMessage(msgText.trim());
    setMsgText('');
  };

  return (
    <>
      {!isOnline && (
        <div className="fixed top-16 inset-x-0 z-40 bg-amber-600 text-white text-xs text-center py-1.5 px-4">
          Modo sin conexión — Mostrando catálogo en caché local.
        </div>
      )}

      {/* Subtle Floating Action Buttons (Bottom-Right, compact so mobile sticky cap < 15%) */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-30 flex items-center gap-2">
        {!isInstalled && (isInstallable || isIOS) && (
          <button
            type="button"
            onClick={() => (isInstallable ? void install() : setShowIOSGuide(true))}
            aria-label="Instalar Step Jane en tu teléfono"
            className="h-11 px-3.5 rounded-full bg-white border border-[#E8E1E0] text-[#1C191A] text-xs font-medium shadow-sm inline-flex items-center gap-1.5 hover:border-[#9D2B53]"
          >
            <Download className="w-3.5 h-3.5 text-[#9D2B53]" />
            <span className="hidden sm:inline">{isIOS ? 'Instalar en iPhone' : 'Instalar App'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setNotifOpen((v) => !v);
            setChatOpen(false);
            const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
            if (unreadIds.length > 0) onMarkAllRead(unreadIds);
          }}
          aria-label={`Notificaciones (${unreadCount})`}
          className="w-11 h-11 rounded-full bg-white border border-[#E8E1E0] text-[#1C191A] shadow-sm flex items-center justify-center relative hover:border-[#9D2B53]"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#9D2B53] text-white text-[10px] font-mono flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setChatOpen((v) => !v);
            setNotifOpen(false);
          }}
          aria-label="Abrir chat de soporte 24/7"
          className="h-11 px-4 rounded-full bg-[#1C191A] text-white text-xs font-medium shadow-sm inline-flex items-center gap-2 hover:bg-[#9D2B53] transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          <span className="hidden sm:inline">Soporte 24/7</span>
        </button>
      </div>

      {/* Notifications Panel */}
      {notifOpen && (
        <div className="fixed bottom-32 lg:bottom-20 right-4 z-40 w-80 sm:w-96 bg-white border border-[#E8E1E0] rounded-2xl shadow-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF8F7] border-b border-[#E8E1E0] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1C191A]">Notificaciones Push</span>
            <button type="button" onClick={() => setNotifOpen(false)} aria-label="Cerrar notificaciones">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 border-b border-[#F0EAE9] flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#5C5456]">{pushStatus || 'Activa alertas de tus pedidos'}</span>
            <button
              type="button"
              onClick={enableBrowserPush}
              className="px-2.5 py-1 rounded bg-[#9D2B53] text-white text-[11px] font-medium shrink-0"
            >
              Activar Push
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-[#F0EAE9]">
            {notifications.length === 0 ? (
              <p className="p-4 text-xs text-[#6B6264]">No tienes notificaciones nuevas.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-3.5 text-xs">
                  <p className="font-semibold text-[#1C191A]">{n.title}</p>
                  <p className="mt-1 text-[#5C5456] leading-relaxed">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 24/7 Live Support Chat */}
      {chatOpen && (
        <div className="fixed bottom-32 lg:bottom-20 right-4 z-40 w-80 sm:w-96 bg-white border border-[#E8E1E0] rounded-2xl shadow-lg overflow-hidden flex flex-col h-96">
          <div className="px-4 py-3 bg-[#1C191A] text-white flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold">Soporte Técnico y Ventas 24/7</p>
              <p className="text-[11px] text-white/75">Respuesta en línea Step Jane</p>
            </div>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Cerrar chat">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#FAF8F7]">
            {supportMessages.map((m) => (
              <div
                key={m.id}
                className={`p-2.5 rounded-xl text-xs max-w-[85%] ${
                  m.senderRole === 'customer'
                    ? 'ml-auto bg-[#9D2B53] text-white'
                    : 'bg-white border border-[#E8E1E0] text-[#1C191A]'
                }`}
              >
                <p className="font-semibold text-[10px] opacity-80">{m.senderName}</p>
                <p className="mt-0.5">{m.text}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleSend} className="p-3 bg-white border-t border-[#E8E1E0] flex gap-2">
            <input
              type="text"
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="Escribe tu consulta..."
              className="flex-1 px-3 py-2 text-xs border border-[#E8E1E0] rounded-lg focus:outline-none focus:border-[#9D2B53]"
            />
            <button
              type="submit"
              aria-label="Enviar consulta de soporte"
              className="px-3 py-2 rounded-lg bg-[#9D2B53] text-white"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* iPhone Safari Install Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 border border-[#E8E1E0]">
            <h3 className="font-display text-2xl font-semibold text-[#1C191A]">
              Instalar Step Jane en iPhone
            </h3>
            <p className="mt-2 text-sm text-[#5C5456] leading-relaxed">
              1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.<br />
              2. Desliza y selecciona <strong>Agregar a inicio</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full py-2.5 rounded-lg bg-[#9D2B53] text-white text-sm font-semibold"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
