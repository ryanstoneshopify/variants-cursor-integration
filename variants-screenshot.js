#!/usr/bin/env node

/**
 * Universal Screenshot & Upload to Variants
 * 
 * Automatically detects project type and takes screenshots:
 * - Web projects: Uses Puppeteer (if available) or Chrome headless
 * - iOS projects: Uses xcrun simctl
 * - Manual: Prompts for URL
 * 
 * USAGE:
 *   node variants-screenshot.js [url] [caption]
 *   node variants-screenshot.js --add [url] [caption]
 *   node variants-screenshot.js --submit [caption]
 * 
 * EXAMPLES:
 *   node variants-screenshot.js                           # Auto-detect
 *   node variants-screenshot.js http://localhost:3000     # Specific URL
 *   node variants-screenshot.js --add                     # Add to collection
 *   node variants-screenshot.js --submit "My variants"    # Submit collection
 */

const fs = require('fs');
const path = require('path');
const { exec, execSync } = require('child_process');

// Check if we're in an iOS project
function isIOSProject() {
    try {
        // Check if we're inside an ios directory or have ios-specific files
        const cwd = process.cwd();
        
        // Check if current directory name is 'ios'
        if (path.basename(cwd) === 'ios') {
            return true;
        }
        
        // Check for ios subdirectory
        if (fs.existsSync('ios')) {
            return true;
        }
        
        // Check for Xcode project files in current directory
        const files = fs.readdirSync('.');
        return files.some(f => f.endsWith('.xcodeproj') || f.endsWith('.xcworkspace'));
    } catch (e) {
        return false;
    }
}

// Check if a port is actually listening
function isPortOpen(port) {
    try {
        const result = execSync(`lsof -i:${port} -sTCP:LISTEN -t`, { 
            stdio: 'pipe',
            timeout: 1000 
        });
        return result.toString().trim().length > 0;
    } catch (e) {
        return false;
    }
}

// Check if we have a web dev server running and find the actual port
function getWebServerURL() {
    const commonPorts = [5173, 3000, 3001, 8080, 8000, 5000, 4200, 4000];
    
    // First, try to read package.json for hints
    let suggestedPorts = [];
    if (fs.existsSync('package.json')) {
        try {
            const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
            
            // Check for Vite
            if (pkg.devDependencies?.vite || pkg.dependencies?.vite) {
                suggestedPorts.push(5173);
            }
            
            // Check for Create React App / Next.js / most common
            if (pkg.devDependencies?.['react-scripts'] || 
                pkg.devDependencies?.next ||
                pkg.dependencies?.next) {
                suggestedPorts.push(3000);
            }
            
            // Check for Vue CLI
            if (pkg.devDependencies?.['@vue/cli-service']) {
                suggestedPorts.push(8080);
            }
            
            // Check for Angular
            if (pkg.devDependencies?.['@angular/cli']) {
                suggestedPorts.push(4200);
            }
        } catch (e) {
            // Ignore JSON parse errors
        }
    }
    
    // Combine suggested ports with common ports (suggested first)
    const portsToCheck = [...new Set([...suggestedPorts, ...commonPorts])];
    
    // Check which ports are actually open
    for (const port of portsToCheck) {
        if (isPortOpen(port)) {
            console.log(`✅ Found dev server running on port ${port}`);
            return `http://localhost:${port}`;
        }
    }
    
    // No port found - return null to prompt user
    return null;
}

// Check if Puppeteer is available
function hasPuppeteer() {
    try {
        require.resolve('puppeteer');
        return true;
    } catch (e) {
        return false;
    }
}

// Check if Playwright is available
function hasPlaywright() {
    try {
        require.resolve('playwright');
        return true;
    } catch (e) {
        return false;
    }
}

// List available iOS simulators
function listIOSSimulators() {
    return new Promise((resolve, reject) => {
        exec('xcrun simctl list devices | grep -E "iPhone|iPad" | grep -v "unavailable"', (error, stdout, stderr) => {
            if (error) {
                reject(error);
                return;
            }
            
            console.log('\n📱 Available iOS Simulators:\n');
            const lines = stdout.trim().split('\n');
            const booted = [];
            const shutdown = [];
            
            lines.forEach(line => {
                if (line.includes('Booted')) {
                    booted.push(line.trim());
                } else if (line.includes('Shutdown')) {
                    shutdown.push(line.trim());
                }
            });
            
            if (booted.length > 0) {
                console.log('🟢 Currently Running:');
                booted.forEach(sim => console.log('   ' + sim));
                console.log('');
            }
            
            if (shutdown.length > 0 && shutdown.length < 20) {
                console.log('⚪ Shutdown (start with: open -a Simulator):');
                shutdown.slice(0, 10).forEach(sim => console.log('   ' + sim));
                if (shutdown.length > 10) {
                    console.log(`   ... and ${shutdown.length - 10} more`);
                }
            }
            
            console.log('\n💡 Usage:');
            console.log('   node variants-screenshot.js --device "iPhone 15 Pro" "Caption"');
            console.log('   node variants-screenshot.js --device "booted" "Caption" (uses currently running sim)');
            console.log('');
            
            resolve();
        });
    });
}

// Take screenshot of current Cursor browser window (or any active window)
async function takeWindowScreenshot(outputPath, autoFallback = false) {
    return new Promise((resolve, reject) => {
        if (!autoFallback) {
            console.log('📸 Interactive screenshot mode...');
            console.log('💡 Drag to select the area to capture, or press ESC to cancel');
        }
        
        // Give user time to prepare (shorter if auto-fallback)
        const delay = autoFallback ? 500 : 1000;
        
        setTimeout(() => {
            // Use interactive mode (-i) for drag-to-select
            // -o flag suppresses sound
            exec(`screencapture -i -o "${outputPath}"`, (error, stdout, stderr) => {
                if (error) {
                    if (autoFallback) {
                        // Silently fail for auto-fallback
                        reject(new Error('WINDOW_CANCELLED'));
                    } else {
                        console.error('❌ Screenshot cancelled or failed');
                        reject(error);
                    }
                    return;
                }
                
                // Check if file was actually created (user might have cancelled)
                if (fs.existsSync(outputPath)) {
                    console.log(`✅ Screenshot saved: ${outputPath}`);
                    resolve(outputPath);
                } else {
                    reject(new Error('WINDOW_CANCELLED'));
                }
            });
        }, delay);
    });
}

// Take iOS simulator screenshot
async function takeIOSScreenshot(outputPath, deviceName = 'booted') {
    return new Promise((resolve, reject) => {
        // If device name contains spaces or special chars, it's likely a device name
        // Otherwise it might be a UUID
        const deviceArg = deviceName === 'booted' ? 'booted' : `"${deviceName}"`;
        
        console.log(`📱 Taking iOS simulator screenshot from: ${deviceName}...`);
        
        exec(`xcrun simctl io ${deviceArg} screenshot "${outputPath}"`, (error, stdout, stderr) => {
            if (error) {
                console.error('❌ Failed to take iOS screenshot:', error.message);
                if (deviceName === 'booted') {
                    console.log('💡 No simulator is currently running.');
                    console.log('💡 Start a simulator or specify one with --device "iPhone 15 Pro"');
                    console.log('💡 Run: node variants-screenshot.js --list-simulators');
                } else {
                    console.log(`💡 Could not find simulator: ${deviceName}`);
                    console.log('💡 Run: node variants-screenshot.js --list-simulators');
                }
                reject(error);
                return;
            }
            console.log(`✅ Screenshot saved: ${outputPath}`);
            resolve(outputPath);
        });
    });
}

// Take web screenshot with Puppeteer
async function takeWebScreenshotPuppeteer(url, outputPath) {
    console.log(`📸 Taking screenshot of ${url} with Puppeteer...`);
    const puppeteer = require('puppeteer');
    
    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    
    try {
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
        await page.screenshot({ path: outputPath, fullPage: true });
        console.log(`✅ Screenshot saved: ${outputPath}`);
    } catch (error) {
        console.error('❌ Failed to load page:', error.message);
        throw error;
    } finally {
        await browser.close();
    }
    
    return outputPath;
}

// Take web screenshot with Playwright
async function takeWebScreenshotPlaywright(url, outputPath) {
    console.log(`📸 Taking screenshot of ${url} with Playwright...`);
    const { chromium } = require('playwright');
    
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1920, height: 1080 });
    
    try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
        await page.screenshot({ path: outputPath, fullPage: true });
        console.log(`✅ Screenshot saved: ${outputPath}`);
    } catch (error) {
        console.error('❌ Failed to load page:', error.message);
        throw error;
    } finally {
        await browser.close();
    }
    
    return outputPath;
}

// Take web screenshot with Chrome headless
async function takeWebScreenshotChrome(url, outputPath) {
    return new Promise((resolve, reject) => {
        console.log(`📸 Taking screenshot of ${url} with Chrome headless...`);
        
        // Try to find Chrome
        const chromePaths = [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
            'google-chrome',
            'chromium'
        ];
        
        let chromePath = chromePaths.find(p => {
            try {
                if (p.startsWith('/')) {
                    return fs.existsSync(p);
                } else {
                    execSync(`which ${p}`, { stdio: 'pipe' });
                    return true;
                }
            } catch (e) {
                return false;
            }
        });
        
        if (!chromePath) {
            reject(new Error('Chrome/Chromium not found'));
            return;
        }
        
        const cmd = `"${chromePath}" --headless --disable-gpu --screenshot="${outputPath}" --window-size=1920,1080 "${url}"`;
        
        exec(cmd, { timeout: 30000 }, (error, stdout, stderr) => {
            if (error) {
                console.error('❌ Failed to take screenshot:', error.message);
                reject(error);
                return;
            }
            console.log(`✅ Screenshot saved: ${outputPath}`);
            resolve(outputPath);
        });
    });
}

// Take screenshot (simplified - always use interactive drag mode unless URL provided)
async function takeScreenshot(url, deviceName = 'booted', useWindow = false) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const filename = `variants-${timestamp}-${Date.now()}.png`;
    
    // If URL is explicitly provided, use headless browser screenshot
    if (url) {
        console.log(`📸 Screenshotting ${url} with headless browser...`);
        
        // Try methods in order of preference
        if (hasPuppeteer()) {
            try {
                return await takeWebScreenshotPuppeteer(url, filename);
            } catch (e) {
                console.log('⚠️  Puppeteer failed, trying alternative...');
            }
        }
        
        if (hasPlaywright()) {
            try {
                return await takeWebScreenshotPlaywright(url, filename);
            } catch (e) {
                console.log('⚠️  Playwright failed, trying alternative...');
            }
        }
        
        // Fallback to Chrome headless
        try {
            return await takeWebScreenshotChrome(url, filename);
        } catch (e) {
            console.error('❌ Failed to screenshot URL');
            console.log('\n💡 Install Puppeteer for better support: npm install --save-dev puppeteer');
            throw new Error('Could not take screenshot');
        }
    }
    
    // No URL provided - use interactive drag mode (works for iOS Simulator, Cursor browser, anything!)
    console.log('📸 Interactive screenshot mode...');
    console.log('💡 Drag to select area to capture:');
    console.log('   - iOS Simulator window');
    console.log('   - Cursor browser window');
    console.log('   - Any application window');
    console.log('   - Or press ESC to cancel');
    
    return await takeWindowScreenshot(filename, false);
}

// Upload to Variants
async function uploadToVariants(screenshotPath, caption, addToCollection = false) {
    return new Promise((resolve, reject) => {
        const cursorCommand = path.join(__dirname, 'cursor-command-example.js');
        
        if (!fs.existsSync(cursorCommand)) {
            console.error('❌ cursor-command-example.js not found in', __dirname);
            console.log('💡 Make sure cursor-command-example.js is in the same directory');
            reject(new Error('cursor-command-example.js not found'));
            return;
        }
        
        const flag = addToCollection ? '--add' : '';
        const cmd = `node "${cursorCommand}" "${screenshotPath}" ${flag} "${caption}"`;
        
        console.log('📤 Uploading to Variants...');
        
        exec(cmd, (error, stdout, stderr) => {
            if (error) {
                console.error('❌ Upload failed:', error.message);
                reject(error);
                return;
            }
            
            console.log(stdout);
            if (stderr) console.error(stderr);
            
            resolve();
        });
    });
}

// Submit collection
async function submitCollection(caption) {
    return new Promise((resolve, reject) => {
        const cursorCommand = path.join(__dirname, 'cursor-command-example.js');
        const cmd = `node "${cursorCommand}" --submit "${caption}"`;
        
        console.log('📤 Submitting collection to Variants...');
        
        exec(cmd, (error, stdout, stderr) => {
            if (error) {
                console.error('❌ Submit failed:', error.message);
                reject(error);
                return;
            }
            
            console.log(stdout);
            if (stderr) console.error(stderr);
            
            resolve();
        });
    });
}

// Main
async function main() {
    const args = process.argv.slice(2);
    
    // List iOS simulators
    if (args[0] === '--list-simulators' || args[0] === '--list-sims') {
        await listIOSSimulators();
        return;
    }
    
    // Show help
    if (args[0] === '--help' || args[0] === '-h') {
        console.log(`
📸 Universal Screenshot & Upload to Variants

USAGE:
  node variants-screenshot.js [options] [url] [caption]
  node variants-screenshot.js --add [options] [url] [caption]
  node variants-screenshot.js --submit [caption]
  node variants-screenshot.js --list-simulators

OPTIONS:
  --window              Screenshot current Cursor browser window (for authenticated sites)
  --device "name"       Specify which iOS simulator (default: "booted")
  --list-simulators     Show all available iOS simulators
  --add                 Add screenshot to collection without posting
  --submit              Submit all collected screenshots
  --help                Show this help

EXAMPLES:
  Interactive Mode (Drag to Select) - DEFAULT for everything:
    node variants-screenshot.js "My screenshot"
    node variants-screenshot.js --add "Variant A"
    node variants-screenshot.js --add "Variant B"
    node variants-screenshot.js --submit "All variants"
    
    Works for:
    - iOS Simulator (drag to select sim window)
    - Cursor browser (drag to select browser)
    - Any application window
    
  URL Mode (Headless Browser) - For specific URLs only:
    node variants-screenshot.js http://localhost:3000 "Homepage"
    node variants-screenshot.js http://localhost:5173/products "Products page"

BEHAVIOR (SIMPLIFIED):
  - No URL provided → Interactive drag mode (universal!) ⭐
  - URL provided → Headless browser screenshot of that URL
  
  💡 Interactive drag mode works for everything:
     ✅ iOS Simulator - drag to select simulator window
     ✅ Cursor browser - drag to select browser window  
     ✅ Any app - drag to select any window
     ✅ Custom area - drag any rectangle on screen

REQUIREMENTS:
  - cursor-command-example.js in the same directory
  - For iOS: iOS Simulator running
  - For web: One of: Puppeteer, Playwright, or Chrome installed
        `);
        return;
    }
    
    // Submit collection
    if (args[0] === '--submit') {
        const caption = args[1] || `Build submission - ${new Date().toLocaleDateString()}`;
        await submitCollection(caption);
        return;
    }
    
    // Check for --window flag
    const useWindow = args.includes('--window');
    if (useWindow) {
        const windowIndex = args.indexOf('--window');
        args.splice(windowIndex, 1);
    }
    
    // Check for --device flag
    let deviceName = 'booted';
    let deviceIndex = args.indexOf('--device');
    if (deviceIndex !== -1 && args[deviceIndex + 1]) {
        deviceName = args[deviceIndex + 1];
        // Remove --device and its value from args
        args.splice(deviceIndex, 2);
    }
    
    // Add to collection
    const addToCollection = args[0] === '--add';
    const startIndex = addToCollection ? 1 : 0;
    
    // Detect URL vs caption: URLs start with http:// or https://
    let url = null;
    let caption = `Build - ${new Date().toLocaleDateString()}`;
    
    if (args[startIndex]) {
        if (args[startIndex].startsWith('http://') || args[startIndex].startsWith('https://')) {
            // First arg is a URL
            url = args[startIndex];
            caption = args[startIndex + 1] || caption;
        } else {
            // First arg is a caption, no URL provided
            url = null;
            caption = args[startIndex];
        }
    }
    
    try {
        const screenshotPath = await takeScreenshot(url, deviceName, useWindow);
        await uploadToVariants(screenshotPath, caption, addToCollection);
    } catch (error) {
        console.error('❌ Failed:', error.message);
        process.exit(1);
    }
}

main().catch(console.error);

