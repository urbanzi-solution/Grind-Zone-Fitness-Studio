import { NextResponse } from 'next/server';
import { writeFile, mkdir, access, stat } from 'fs/promises';
import { join } from 'path';
import { constants } from 'fs';

// Force edge runtime for better compatibility
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request) {
  console.log('[add_trainer_pro_pic] ========== UPLOAD REQUEST STARTED ==========');
  
  let trainer_id = 'unknown';
  let buffer = null;
  
  try {
    // Step 1: Parse FormData
    console.log('[add_trainer_pro_pic] Step 1: Parsing FormData...');
    const formData = await request.formData();
    console.log('[add_trainer_pro_pic] FormData parsed successfully');
    
    // Step 2: Get trainer_id
    trainer_id = formData.get('trainer_id')?.toString();
    console.log('[add_trainer_pro_pic] Step 2: Trainer ID:', trainer_id);
    
    if (!trainer_id) {
      console.error('[add_trainer_pro_pic] ERROR: No trainer_id provided');
      return NextResponse.json(
        { error: 'Trainer ID is required' },
        { status: 400 }
      );
    }
    
    // Step 3: Get file
    const file = formData.get('pro_pic');
    console.log('[add_trainer_pro_pic] Step 3: File received:', file ? 'YES' : 'NO');
    
    if (!file) {
      console.error('[add_trainer_pro_pic] ERROR: No file provided');
      return NextResponse.json(
        { error: 'File is required' },
        { status: 400 }
      );
    }
    
    console.log('[add_trainer_pro_pic] File details: name=' + file.name + ', size=' + file.size + ', type=' + file.type);
    
    // Step 4: Convert to buffer
    console.log('[add_trainer_pro_pic] Step 4: Converting to buffer...');
    const arrayBuffer = await file.arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
    console.log('[add_trainer_pro_pic] Buffer created: ' + buffer.length + ' bytes');
    
    // Step 5: Prepare directory
    console.log('[add_trainer_pro_pic] Step 5: Preparing directory...');
    const uploadsDir = join(process.cwd(), 'uploads');
    const trainersDir = join(uploadsDir, 'trainers');
    console.log('[add_trainer_pro_pic] Target directory: ' + trainersDir);
    
    // Create directories
    try {
      await mkdir(uploadsDir, { recursive: true });
      await mkdir(trainersDir, { recursive: true });
      console.log('[add_trainer_pro_pic] Directories created/verified');
    } catch (mkdirErr) {
      console.error('[add_trainer_pro_pic] Directory creation error:', mkdirErr);
      // Continue anyway, directory might already exist
    }
    
    // Check if writable
    try {
      await access(trainersDir, constants.W_OK);
      console.log('[add_trainer_pro_pic] Directory is writable: YES');
    } catch (accessErr) {
      console.error('[add_trainer_pro_pic] Directory NOT writable:', accessErr);
      return NextResponse.json(
        { error: 'Upload directory is not writable. Check server permissions.' },
        { status: 500 }
      );
    }
    
    // Step 6: Save file (simple, no processing)
    console.log('[add_trainer_pro_pic] Step 6: Saving file...');
    const filename = `${trainer_id}.webp`;
    const filePath = join(trainersDir, filename);
    console.log('[add_trainer_pro_pic] Full path: ' + filePath);
    
    // FORCE WRITE - No Sharp, no processing, just raw save
    await writeFile(filePath, buffer);
    console.log('[add_trainer_pro_pic] File written successfully');
    
    // Step 7: Verify file exists
    console.log('[add_trainer_pro_pic] Step 7: Verifying file...');
    const stats = await stat(filePath);
    console.log('[add_trainer_pro_pic] File verified: ' + stats.size + ' bytes on disk');
    
    // Step 8: Return success
    const publicPath = `/uploads/trainers/${filename}`;
    console.log('[add_trainer_pro_pic] Step 8: Success! Public path: ' + publicPath);
    console.log('[add_trainer_pro_pic] ========== UPLOAD COMPLETED SUCCESSFULLY ==========');
    
    return NextResponse.json({
      success: true,
      message: 'File uploaded successfully',
      path: publicPath,
      size: stats.size
    });
    
  } catch (error) {
    // Comprehensive error logging
    console.error('[add_trainer_pro_pic] ========== UPLOAD FAILED ==========');
    console.error('[add_trainer_pro_pic] Trainer ID:', trainer_id);
    console.error('[add_trainer_pro_pic] Error name:', error?.name);
    console.error('[add_trainer_pro_pic] Error message:', error?.message);
    console.error('[add_trainer_pro_pic] Error stack:', error?.stack);
    console.error('[add_trainer_pro_pic] Buffer size:', buffer ? buffer.length : 'N/A');
    console.error('[add_trainer_pro_pic] Working directory:', process.cwd());
    console.error('[add_trainer_pro_pic] ========================================');
    
    return NextResponse.json(
      {
        error: error?.message || 'Upload failed',
        details: String(error),
        trainer_id: trainer_id
      },
      { status: 500 }
    );
  }
}

// Also support GET for health checking
export async function GET() {
  console.log('[add_trainer_pro_pic] Health check requested');
  return NextResponse.json({
    status: 'OK',
    endpoint: '/api/add_trainer_pro_pic',
    method: 'POST',
    timestamp: new Date().toISOString()
  });
}
