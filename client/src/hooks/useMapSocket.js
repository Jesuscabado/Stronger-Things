import { useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL
    || import.meta.env.VITE_API_URL
    || "http://localhost:3001";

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

        socket.on("mapSync",      (data) => handlersRef.current.onMapSync?.(data));
        socket.on("tokenMoved",   (data) => handlersRef.current.onTokenMoved?.(data));
        socket.on("dmUpdate",     (data) => handlersRef.current.onDmUpdate?.(data));
        socket.on("presence",     (data) => handlersRef.current.onPresence?.(data));
        socket.on("selfInfo",     (data) => handlersRef.current.onSelfInfo?.(data));
        socket.on("combat:state", (data) => handlersRef.current.onCombatState?.(data));
        socket.on("error",        (msg)  => handlersRef.current.onError?.(msg));

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [mapId, token, characterId, campaignId]);

    const emitTokenMoved = useCallback((tokenId, x, y) => {
        socketRef.current?.emit("tokenMoved", { mapId, tokenId, x, y });
    }, [mapId]);

    const emitDmUpdate = useCallback((patch) => {
        socketRef.current?.emit("dmUpdate", { mapId, patch });
    }, [mapId]);

    // ── Emisores de combate ──────────────────────────────────────────────────
    const emit = useCallback((event, payload) => {
        socketRef.current?.emit(event, { mapId, ...payload });
    }, [mapId]);

    const combat = {
        start:      (entries)                      => emit("combat:start",      { entries }),
        end:        ()                             => emit("combat:end",        {}),
        next:       ()                             => emit("combat:next",       {}),
        prev:       ()                             => emit("combat:prev",       {}),
        setInit:    (tokenId, initiative)          => emit("combat:initiative", { tokenId, initiative }),
        setHp:      (tokenId, current, max)        => emit("combat:hp",        { tokenId, current, max }),
        condition:  (tokenId, condition, active)   => emit("combat:condition", { tokenId, condition, active }),
        deathSave:  (tokenId, type, value)         => emit("combat:deathSave", { tokenId, type, value }),
        action:     (tokenId, actionType, used)    => emit("combat:action",    { tokenId, actionType, used }),
        movement:   (tokenId, used)                => emit("combat:movement",  { tokenId, used }),
    };

    return { emitTokenMoved, emitDmUpdate, combat };
}
