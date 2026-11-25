// Test script to verify upload directory permissions and Sharp availability
// Run this with: node test-upload-setup.js

const fs = require('fs');
const path = require('path');

console.log('=== Gym App Upload Setup Diagnostic ===\n');

// Test 1: Check directories
console.log('1. Checking upload directories...');
const dirs = [
  path.join(process.cwd(), 'uploads'),
  path.join(process.cwd(), 'uploads', 'profiles'),
  path.join(process.cwd(), 'uploads', 'trainers'),
];

dirs.forEach(dir => {
  try {
    if (fs.existsSync(dir)) {
      console.log(`  ✓ ${dir} exists`);
      try {
        fs.accessSync(dir, fs.constants.W_OK);
        console.log(`    ✓ Writable`);
      } catch (e) {
        console.log(`    ✗ NOT WRITABLE - This will cause upload failures!`);
      }
    } else {
      console.log(`  ✗ ${dir} does NOT exist`);
      try {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`    ✓ Created successfully`);
      } catch (e) {
        console.log(`    ✗ Failed to create: ${e.message}`);
      }
    }
  } catch (e) {
    console.log(`  ✗ Error checking ${dir}: ${e.message}`);
  }
});

// Test 2: Check Sharp
console.log('\n2. Checking Sharp library...');
try {
  const sharp = require('sharp');
  console.log('  ✓ Sharp is installed');
  
  // Get Sharp version
  console.log(`  Version: ${sharp.versions.sharp}`);
  console.log(`  libvips: ${sharp.versions.vips}`);
  
  // Test Sharp functionality
  const testBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  
  sharp(testBuffer)
    .webp({ quality: 70 })
    .toBuffer()
    .then(() => {
      console.log('  ✓ Sharp processing works!');
    })
    .catch((err) => {
      console.log(`  ✗ Sharp processing failed: ${err.message}`);
      console.log('  → Fallback mode will be used (saving original files)');
    });
    
} catch (e) {
  console.log(`  ✗ Sharp is NOT available: ${e.message}`);
  console.log('  → Fallback mode will be used (saving original files)');
}

// Test 3: Write test
console.log('\n3. Testing file write...');
const testFile = path.join(process.cwd(), 'uploads', 'profiles', 'test-write.txt');
try {
  fs.writeFileSync(testFile, 'test');
  console.log('  ✓ Write test successful');
  fs.unlinkSync(testFile);
  console.log('  ✓ Cleanup successful');
} catch (e) {
  console.log(`  ✗ Write test failed: ${e.message}`);
  console.log('  → Check directory permissions!');
}

console.log('\n=== Diagnostic Complete ===');
console.log('\nIf you see any ✗ marks above, those issues need to be fixed for uploads to work.\n');
