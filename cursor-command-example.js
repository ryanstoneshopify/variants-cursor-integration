#!/usr/bin/env node

/**
 * Variants Screenshot Upload - Cursor Command
 * 
 * This command allows you to automatically upload screenshots to Variants
 * from your Cursor project. Supports single or multiple screenshots per post.
 * 
 * SETUP:
 * 1. Copy this file to your project or save it globally
 * 2. Make it executable: chmod +x cursor-command-example.js
 * 
 * USAGE EXAMPLES:
 * 
 * Single screenshot (auto-submit):
 *   node cursor-command-example.js screenshot.png "My production build"
 * 
 * Multiple screenshots at once:
 *   node cursor-command-example.js file1.png file2.png file3.png "Caption"
 * 
 * Collect screenshots, then submit:
 *   node cursor-command-example.js screenshot1.png --add
 *   node cursor-command-example.js screenshot2.png --add
 *   node cursor-command-example.js screenshot3.png --add
 *   node cursor-command-example.js --submit "All three variants"
 * 
 * View collected screenshots:
 *   node cursor-command-example.js --list
 * 
 * Clear collected screenshots:
 *   node cursor-command-example.js --clear
 * 
 * Manual review before posting:
 *   node cursor-command-example.js file.png "Caption" --no-auto-submit
 * 
 * CURSOR RULES INTEGRATION:
 * Add this to your .cursorrules file:
 * 
 * ```
 * When I say "add to variants", take a screenshot and run:
 *   node cursor-command-example.js screenshot.png --add
 * 
 * When I say "post to variants", if there are collected screenshots, run:
 *   node cursor-command-example.js --submit "Production build - [date]"
 * Otherwise take a screenshot and run:
 *   node cursor-command-example.js screenshot.png "Production build - [date]"
 * ```
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Storage for collected screenshots
const STORAGE_DIR = path.join(os.tmpdir(), '.variants-screenshots');
const STORAGE_FILE = path.join(STORAGE_DIR, 'collected.json');

// Ensure storage directory exists
function ensureStorageDir() {
    if (!fs.existsSync(STORAGE_DIR)) {
        fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
}

// Get collected screenshots
function getCollected() {
    if (!fs.existsSync(STORAGE_FILE)) {
        return [];
    }
    try {
        const data = fs.readFileSync(STORAGE_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        return [];
    }
}

// Save collected screenshots
function saveCollected(screenshots) {
    ensureStorageDir();
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(screenshots, null, 2));
}

// Add screenshot to collection
function addToCollection(screenshotPath) {
    if (!fs.existsSync(screenshotPath)) {
        console.error(`❌ Screenshot not found: ${screenshotPath}`);
        process.exit(1);
    }
    
    const collected = getCollected();
    const absolutePath = path.resolve(screenshotPath);
    
    // Check if already added
    if (collected.find(s => s.path === absolutePath)) {
        console.log(`⚠️  Already in collection: ${path.basename(screenshotPath)}`);
        return;
    }
    
    collected.push({
        path: absolutePath,
        filename: path.basename(screenshotPath),
        addedAt: new Date().toISOString()
    });
    
    saveCollected(collected);
    console.log(`✅ Added to collection: ${path.basename(screenshotPath)}`);
    console.log(`📊 Total screenshots: ${collected.length}`);
    console.log(`💡 Run with --list to see all, or --submit "caption" to post`);
}

// List collected screenshots
function listCollected() {
    const collected = getCollected();
    if (collected.length === 0) {
        console.log('📭 No screenshots collected yet');
        console.log('💡 Use --add flag to collect screenshots');
        return;
    }
    
    console.log(`\n📸 Collected Screenshots (${collected.length}):\n`);
    collected.forEach((s, i) => {
        const exists = fs.existsSync(s.path) ? '✓' : '✗';
        // Output absolute path to make it clickable in Cursor
        console.log(`  ${i + 1}. [${exists}] ${s.path}`);
    });
    console.log('\n💡 Run with --submit "caption" to post all');
    console.log('💡 Run with --clear to remove all\n');
}

// Clear collected screenshots
function clearCollected() {
    const collected = getCollected();
    if (collected.length === 0) {
        console.log('📭 No screenshots to clear');
        return;
    }
    
    saveCollected([]);
    console.log(`🗑️  Cleared ${collected.length} screenshot(s)`);
}

async function uploadToVariants(screenshotPaths, caption = '', autoSubmit = true) {
    // Validate all screenshots exist
    const validPaths = [];
    for (const screenshotPath of screenshotPaths) {
        if (!fs.existsSync(screenshotPath)) {
            console.error(`❌ Screenshot not found: ${screenshotPath}`);
            process.exit(1);
        }
        validPaths.push(screenshotPath);
    }
    
    // Read all screenshots and convert to base64
    const screenshots = [];
    const filenames = [];
    
    console.log(`📸 Preparing ${validPaths.length} screenshot(s)...`);
    for (const screenshotPath of validPaths) {
        const screenshot = fs.readFileSync(screenshotPath);
        const base64 = `data:image/png;base64,${screenshot.toString('base64')}`;
        const filename = path.basename(screenshotPath);
        
        screenshots.push(base64);
        filenames.push(filename);
        console.log(`   ✓ ${filename}`);
    }

    console.log(`📝 Caption: ${caption || '(none)'}`);
    console.log(`🚀 Auto-submit: ${autoSubmit ? 'Yes' : 'No (manual review)'}`);
    console.log('');
    console.log('🌐 Opening Variants directly...');
    console.log('💡 If you see a login page, authenticate with your Shopify Google account');

    // Create HTML file that will open Variants and send the message
    const uploaderHTML = `
<!DOCTYPE html>
<html>
<head>
    <title>Uploading to Variants...</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }
        .container {
            text-align: center;
            padding: 40px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            backdrop-filter: blur(10px);
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            min-width: 400px;
        }
        .spinner {
            border: 4px solid rgba(255, 255, 255, 0.3);
            border-top: 4px solid white;
            border-radius: 50%;
            width: 50px;
            height: 50px;
            animation: spin 1s linear infinite;
            margin: 20px auto;
        }
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        .status {
            margin-top: 20px;
            font-size: 18px;
        }
        .success { color: #4ade80; }
        .error { color: #f87171; }
        .count {
            font-size: 14px;
            opacity: 0.9;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🎨 Variants Upload</h1>
        <div class="count">${screenshots.length} screenshot${screenshots.length !== 1 ? 's' : ''}</div>
        <div class="spinner" id="spinner"></div>
        <div class="status" id="status">Opening Variants...</div>
    </div>
    
    <script>
        const screenshotsData = ${JSON.stringify(screenshots)};
        const caption = ${JSON.stringify(caption)};
        const autoSubmit = ${autoSubmit};
        const filenames = ${JSON.stringify(filenames)};
        
        // Store data in sessionStorage that Variants can access
        // (Won't work cross-origin, so we still need postMessage)
        
        // Open Variants directly (not as popup) if user prefers
        // But for postMessage to work, we need the window reference
        const variantsWindow = window.open('https://variants.quick.shopify.io', '_blank');
        
        if (!variantsWindow) {
            document.getElementById('status').innerHTML = '❌ <span class="error">Could not open Variants. Please allow new tabs.</span>';
            document.getElementById('spinner').style.display = 'none';
            console.error('Failed to open window. Please allow new tabs for this page.');
        } else {
            document.getElementById('status').textContent = 'Waiting for Variants to load...';
            document.getElementById('status').innerHTML = 'Waiting for Variants to load...<br><small style="opacity: 0.8;">(Authenticate with Google if prompted)</small>';
            
            let attempts = 0;
            const maxAttempts = 100; // 20 seconds to allow for auth
            
            // Ping until Variants is ready
            const pingInterval = setInterval(() => {
                attempts++;
                if (attempts > maxAttempts) {
                    clearInterval(pingInterval);
                    document.getElementById('status').innerHTML = '❌ <span class="error">Timeout: Variants did not respond</span>';
                    document.getElementById('spinner').style.display = 'none';
                    return;
                }
                
                try {
                    variantsWindow.postMessage({
                        type: 'CURSOR_UPLOAD_PING'
                    }, 'https://variants.quick.shopify.io');
                } catch (e) {
                    console.error('Error pinging Variants:', e);
                }
            }, 200);
            
            // Listen for responses
            window.addEventListener('message', (event) => {
                if (event.origin !== 'https://variants.quick.shopify.io') return;
                
                if (event.data.type === 'CURSOR_UPLOAD_PONG') {
                    if (event.data.ready) {
                        clearInterval(pingInterval);
                        document.getElementById('status').textContent = 'Uploading screenshots...';
                        
                        // Send the upload request
                        variantsWindow.postMessage({
                            type: 'CURSOR_UPLOAD_REQUEST',
                            data: {
                                screenshots: screenshotsData,
                                filenames: filenames,
                                caption: caption,
                                autoSubmit: autoSubmit
                            }
                        }, 'https://variants.quick.shopify.io');
                    }
                } else if (event.data.type === 'CURSOR_UPLOAD_SUCCESS') {
                    document.getElementById('status').innerHTML = 
                        '✅ <span class="success">Successfully uploaded!</span><br>' +
                        '<a href="' + event.data.url + '" target="_blank" style="color: white; margin-top: 10px; display: inline-block;">View Post</a>';
                    document.getElementById('spinner').style.display = 'none';
                    
                    console.log('✅ Upload successful!');
                    console.log('🔗 View at:', event.data.url);
                    
                    // Close this window after a delay if auto-submit
                    if (autoSubmit) {
                        setTimeout(() => {
                            window.close();
                        }, 3000);
                    }
                } else if (event.data.type === 'CURSOR_UPLOAD_ERROR') {
                    document.getElementById('status').innerHTML = 
                        '❌ <span class="error">Upload failed: ' + event.data.error + '</span>';
                    document.getElementById('spinner').style.display = 'none';
                    console.error('❌ Upload failed:', event.data.error);
                }
            });
        }
    </script>
</body>
</html>
    `;

    // Write temporary HTML file
    const tempFile = path.join(process.cwd(), '.variants-upload-temp.html');
    fs.writeFileSync(tempFile, uploaderHTML);

    // Open in default browser
    const opener = require('child_process');
    const platform = process.platform;
    
    let command;
    if (platform === 'darwin') {
        command = `open "${tempFile}"`;
    } else if (platform === 'win32') {
        command = `start "${tempFile}"`;
    } else {
        command = `xdg-open "${tempFile}"`;
    }

    opener.exec(command, (error) => {
        if (error) {
            console.error('❌ Failed to open browser:', error);
            console.log('📄 Manual upload HTML created at:', tempFile);
            console.log('Please open this file in your browser.');
        } else {
            console.log('✅ Browser opened!');
            console.log('💡 The upload will complete in your browser.');
            console.log('');
            
            // Clean up temp file after a delay
            if (autoSubmit) {
                setTimeout(() => {
                    try {
                        if (fs.existsSync(tempFile)) {
                            fs.unlinkSync(tempFile);
                        }
                    } catch (e) {
                        // Ignore cleanup errors
                    }
                }, 15000);
            }
        }
    });
}

// Parse command line arguments
const args = process.argv.slice(2);

if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
📸 Variants Screenshot Uploader

USAGE:
  Single screenshot:
    node cursor-command-example.js <screenshot-path> [caption] [--no-auto-submit]

  Multiple screenshots:
    node cursor-command-example.js <file1> <file2> <file3> [caption] [--no-auto-submit]

  Collect mode (batch multiple screenshots):
    node cursor-command-example.js <screenshot-path> --add
    node cursor-command-example.js --submit [caption]
    node cursor-command-example.js --list
    node cursor-command-example.js --clear

EXAMPLES:
  Single screenshot:
    node cursor-command-example.js screenshot.png "Production build"

  Multiple screenshots at once:
    node cursor-command-example.js desktop.png mobile.png tablet.png "All views"

  Collect and submit:
    node cursor-command-example.js variant-a.png --add
    node cursor-command-example.js variant-b.png --add
    node cursor-command-example.js variant-c.png --add
    node cursor-command-example.js --submit "Three design variants"

  Manual review:
    node cursor-command-example.js design.png "New design" --no-auto-submit

OPTIONS:
  --add               Add screenshot to collection without posting
  --submit [caption]  Post all collected screenshots
  --list              Show collected screenshots
  --clear             Clear collected screenshots
  --no-auto-submit    Open the upload modal for manual review before posting
  --help, -h          Show this help message
    `);
    process.exit(0);
}

// Handle special commands
if (args[0] === '--list') {
    listCollected();
    process.exit(0);
}

if (args[0] === '--clear') {
    clearCollected();
    process.exit(0);
}

if (args[0] === '--submit') {
    (async () => {
        const collected = getCollected();
        if (collected.length === 0) {
            console.error('❌ No screenshots collected. Use --add to collect screenshots first.');
            process.exit(1);
        }
        
        // Verify all files still exist
        const missingFiles = collected.filter(s => !fs.existsSync(s.path));
        if (missingFiles.length > 0) {
            console.error('❌ Some collected files no longer exist:');
            missingFiles.forEach(s => console.error(`   - ${s.filename}`));
            console.log('\n💡 Run --clear to reset and try again');
            process.exit(1);
        }
        
        const caption = args[1] || '';
        const screenshotPaths = collected.map(s => s.path);
        
        try {
            await uploadToVariants(screenshotPaths, caption, true);
            // Don't auto-clear - let user confirm upload succeeded in browser first
            console.log('');
            console.log('⚠️  Collection NOT cleared automatically.');
            console.log('💡 After confirming upload in browser, run: node cursor-command-example.js --clear');
            console.log('💡 Or to retry if popup was blocked, just run: node cursor-command-example.js --submit');
        } catch (error) {
            console.error('❌ Upload failed, collection not cleared');
            console.error(error);
        }
    })();
    
    // Exit handled by the async function above
    return;
}

// Handle --add flag
if (args.includes('--add')) {
    const screenshotPath = args[0];
    addToCollection(screenshotPath);
    process.exit(0);
}

// Normal mode: collect all file arguments
const screenshotPaths = [];
let caption = '';
let autoSubmit = true;

for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '--no-auto-submit') {
        autoSubmit = false;
    } else if (arg.startsWith('--')) {
        // Unknown flag
        console.error(`❌ Unknown option: ${arg}`);
        console.log('💡 Run with --help to see available options');
        process.exit(1);
    } else if (arg.match(/\.(png|jpg|jpeg|gif|webp)$/i)) {
        // It's a file
        screenshotPaths.push(arg);
    } else {
        // It's the caption (first non-file, non-flag argument)
        caption = arg;
    }
}

if (screenshotPaths.length === 0) {
    console.error('❌ No screenshot files provided');
    console.log('💡 Run with --help to see usage examples');
    process.exit(1);
}

uploadToVariants(screenshotPaths, caption, autoSubmit);
