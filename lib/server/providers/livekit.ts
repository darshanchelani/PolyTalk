import { RoomServiceClient } from 'livekit-server-sdk';
/** Operator-only connectivity primitive. Never expose room names, errors or credentials to browsers. */
export async function checkLiveKitConnection(config: {url: string; apiKey: string; apiSecret: string}): Promise<void> {
 const url = new URL(config.url);
 if (!['https:', 'wss:'].includes(url.protocol) || url.username || url.password || !config.apiKey || !config.apiSecret) throw new Error('LiveKit is not configured');
 if (url.protocol === 'wss:') url.protocol = 'https:';
 const client = new RoomServiceClient(url.origin, config.apiKey, config.apiSecret);
 await client.listRooms();
}
// No room tokens are issued: targeted audio routing, lifecycle and participant authorization
// must be implemented and tested before a join endpoint can safely exist.
