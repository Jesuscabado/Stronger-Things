import { useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL
    || import.meta.env.VITE_API_URL
    || "http://localhost:3001";

/**
 * Hook para conectarse a una sala de mapa en tiempo real.
 *
 * @param {string} mapId        - ID del mapa
 * @param {string} token        - JWT del usuario
 * @param {string} characterId  - ID del personaje del jugador (null si es el DM)
 * @param {object} handlers     - { onMapSync, onTokenMoved, onDmUpdate, onPresence, onError }
 */
export function useMapSocket(mapId, token, characterId, campaignId, handlers) {
    const socketRef = useRef(null);
    const handlersRef = useRef(handlers);
    handlersRef.current = handlers;

    useEffect(() => {
        if (!mapId || !token) return;

        const socket = io(SOCKET_URL, {
            auth: { token },
            transports: ["polling", "websocket"]
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            socket.emit("joinRoom", {
                mapId,
                campaignId:  campaignId  || null,
                characterId: characterId || null
            });
        });

        socket.on("mapSync",     (data) => handlersRef.current.onMapSync?.(data));
        socket.on("tokenMoved",  (data) => handlersRef.current.onTokenMoved?.(data));
        socket.on("dmUpdate",    (data) => handlersRef.current.onDmUpdate?.(data));
        socket.on("presence",    (data) => handlersRef.current.onPresence?.(data));
        socket.on("selfInfo",    (data) => handlersRef.current.onSelfInfo?.(data));
        socket.on("error",       (msg)  => handlersRef.current.onError?.(msg));

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [mapId, token, characterId, campaignId]);

    /** Envía que un token se movió */
    const emitTokenMoved = useCallback((tokenId, x, y) => {
        socketRef.current?.emit("tokenMoved", { mapId, tokenId, x, y });
    }, [mapId]);

    /** DM: envía un parche del mapa (terrain, tokens, walls) */
    const emitDmUpdate = useCallback((patch) => {
        socketRef.current?.emit("dmUpdate", { mapId, patch });
    }, [mapId]);

    return { emitTokenMoved, emitDmUpdate };
}
