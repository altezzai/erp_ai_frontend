import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { tokenStorage } from '@/lib/api';

const WS_URL = import.meta.env.VITE_WS_URL || window.location.origin;

/**
 * Connects to the authenticated /realtime Socket.IO namespace and keeps
 * Kanban/Scrum boards, backlogs, and sprints synchronized in real time.
 */
export function useBoardSocket(boardId?: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const token = tokenStorage.get();
    if (!boardId || !token) return;

    const socket: Socket = io(`${WS_URL}/realtime`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });

    socket.on('connect', () => {
      socket.emit('board:join', { boardId });
    });

    const invalidateBoard = () => {
      void queryClient.invalidateQueries({ queryKey: ['boards', boardId] });
      void queryClient.invalidateQueries({ queryKey: ['sprints'] });
    };

    socket.on('board:task_moved', invalidateBoard);
    socket.on('sprint:updated', invalidateBoard);
    socket.on('backlog:reordered', invalidateBoard);

    return () => {
      socket.emit('board:leave', { boardId });
      socket.disconnect();
    };
  }, [boardId, queryClient]);
}
