import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';

// Try to load Sharp
let sharpAvailable = false;
let sharpError = null;
try {
  require('sharp');
  sharpAvailable = true;
} catch (e) {
  sharpError = e.message;
}

export async function GET(request) {
  const checks = {
    timestamp: new Date().toISOString(),
    sharp: {
      available: sharpAvailable,
      error: sharpError
    },
    directories: {},
    permissions: {}
  };

  // Check directories
  const dirs = [
    { name: 'uploads', path: path.join(process.cwd(), 'uploads') },
    { name: 'uploads/profiles', path: path.join(process.cwd(), 'uploads', 'profiles') },
    { name: 'uploads/trainers', path: path.join(process.cwd(), 'uploads', 'trainers') }
  ];

  for (const dir of dirs) {
    try {
      const exists = fs.existsSync(dir.path);
      checks.directories[dir.name] = {
        exists,
        path: dir.path
      };

      if (exists) {
        try {
          fs.accessSync(dir.path, fs.constants.W_OK);
          checks.permissions[dir.name] = 'writable';
        } catch (e) {
          checks.permissions[dir.name] = 'NOT writable - ' + e.message;
        }
      } else {
        checks.permissions[dir.name] = 'directory does not exist';
      }
    } catch (e) {
      checks.directories[dir.name] = { error: e.message };
    }
  }

  // Overall status
  const allDirsExist = Object.values(checks.directories).every(d => d.exists);
  const allWritable = Object.values(checks.permissions).every(p => p === 'writable');
  
  checks.status = allDirsExist && allWritable ? 'HEALTHY' : 'ISSUES DETECTED';
  checks.ready = allDirsExist && allWritable;

  return NextResponse.json(checks, { 
    status: checks.ready ? 200 : 500 
  });
}
