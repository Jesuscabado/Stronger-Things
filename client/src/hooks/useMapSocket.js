import { useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL
    || import.meta.env.VITE_API_URL
    || "http://localhost:3001";

const connect = (token) => io(SOCKET_URL, { auth: { token }, transports: ["polling", "websocket"] });

/** Conexión a la sala en vivo de una sesión de campaña. */
export function useSessionSocket(campaignId, sessionId, token, handlers) {
    const socketRef = useRef(null);
    const handlersRef = useRef(handlers);
    handlersRef.current = handlers;

    useEffect(() => {
        if (!campaignId || !sessionId || !token) return;

        const socket = connect(token);
        socketRef.current = socket;

        socket.on("connect", () => socket.emit("joinRoom", { campaignId, sessionId }));

        socket.on("mapSync",      (data) => handlersRef.current.onMapSync?.(data));
        socket.on("tokenMoved",   (data) => handlersRef.current.onTokenMoved?.(data));
        socket.on("presence",     (data) => handlersRef.current.onPresence?.(data));
        socket.on("selfInfo",     (data) => handlersRef.current.onSelfInfo?.(data));
        socket.on("combat:state", (data) => handlersRef.current.onCombatState?.(data));
        socket.on("attack:options", (data) => handlersRef.current.onAttackOptions?.(data));
        socket.on("warning",      (msg)  => handlersRef.current.onWarning?.(msg));
        socket.on("error",        (msg)  => handlersRef.current.onError?.(msg));

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [campaignId, sessionId, token]);

    const emit = useCallback((event, payload) => {
        socketRef.current?.emit(event, { sessionId, ...payload });
    }, [sessionId]);

    const emitTokenMoved = useCallback((mapId, tokenId, x, y) => emit("tokenMoved", { mapId, tokenId, x, y }), [emit]);
    const emitSetMap     = useCallback((mapId) => emit("setMap", { mapId }), [emit]);

    // ── Emisores de combate ──────────────────────────────────────────────────
    const combat = {
        start:      (entries)                      => emit("combat:start",      { entries }),
        end:        ()                             => emit("combat:end",        {}),
        next:       ()                             => emit("combat:next",       {}),
        prev:       ()                             => emit("combat:prev",       {}),
        setInit:    (tokenId, initiative)          => emit("combat:initiative", { tokenId, initiative }),
        setHp:      (tokenId, current, max)        => emit("combat:hp",         { tokenId, current, max }),
        condition:  (tokenId, condition, active)   => emit("combat:condition",  { tokenId, condition, active }),
        deathSave:  (tokenId, type, value)         => emit("combat:deathSave",  { tokenId, type, value }),
        action:     (tokenId, actionType, used)    => emit("combat:action",     { tokenId, actionType, used }),
        movement:   (tokenId, used)                => emit("combat:movement",   { tokenId, used }),
        attackOptions: (tokenId)                   => emit("attack:options",    { tokenId }),
        attack:     (payload)                      => emit("combat:attack",     payload),
        resolve:    (attackId, apply, damage)      => emit("combat:resolve",    { attackId, apply, damage }),
    };

    return { emitTokenMoved, emitSetMap, combat };
}

/** El editor sigue los movimientos hechos en las salas para no guardar posiciones viejas. */
export function useMapWatch(mapId, token, onTokenMoved) {
    const socketRef = useRef(null);
    const handlerRef = useRef(onTokenMoved);
    handlerRef.current = onTokenMoved;

    useEffect(() => {
        if (!mapId || !token) return;
        const socket = connect(token);
        socketRef.current = socket;
        socket.on("connect", () => socket.emit("watchMap", { mapId }));
        socket.on("tokenMoved", (data) => handlerRef.current(data));
        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [mapId, token]);
}
