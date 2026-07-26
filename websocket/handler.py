import json
import asyncio
from fastapi import WebSocket, WebSocketDisconnect

class AudioStreamConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"WebSocket Client Connected. Active connections: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            print(f"WebSocket Client Disconnected. Active connections: {len(self.active_connections)}")

    async def broadcast_event(self, event_type: str, payload: dict):
        message = json.dumps({"type": event_type, "payload": payload})
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception as e:
                print(f"Error broadcasting to client: {e}")

ws_manager = AudioStreamConnectionManager()
