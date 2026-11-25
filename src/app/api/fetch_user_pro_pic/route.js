import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const membershipId = searchParams.get('membershipId') || searchParams.get('membership_id') || '';

    if (!membershipId) {
      return new Response(JSON.stringify({ error: 'Missing membershipId' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    const filePath = path.join(process.cwd(), 'uploads', 'profiles', `${membershipId}.webp`);
    const exists = await fs.promises
      .access(filePath, fs.constants.F_OK)
      .then(() => true)
      .catch(() => false);

    if (!exists) {
      return new Response(null, { status: 404 });
    }

    const buffer = await fs.promises.readFile(filePath);
    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || String(err) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
