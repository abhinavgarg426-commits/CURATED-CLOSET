/**
 * trends.js — Daily Dynamic Rotation System
 * Fetches trending Pinterest data or falls back to curated daily aesthetics
 * Auto-updates "Daily Visual Inspiration" and "Shop The Look" every 24 hours
 */

const TRENDS_CONFIG = {
    // Pinterest API credentials (replace with actual values when available)
    pinterestAccessToken: null,
    pinterestBoardId: null,
    
    // Local storage key for last update
    STORAGE_KEY: 'curatedcloset_trends',
    CACHE_DURATION: 24 * 60 * 60 * 1000, // 24 hours in ms
    
    // Fallback curated content (7-day rotation)
    dailyAesthetics: {
        0: { // Sunday
            name: 'Soft Metallics',
            desc: 'Rose gold, champagne, and soft silver tones for the relaxed weekend aesthetic.',
            nail: ['Champagne Glitter', 'Rose Gold Ombre', 'Soft Silver French'],
            hair: ['Textured Waves', 'Low Bun', 'Half-Up Flow']
        },
        1: { // Monday
            name: 'Cherry Red Energy',
            desc: 'Bold, confident, and unapologetically striking. Classic red tones take center stage.',
            nail: ['Crimson Chrome', 'Classic Red French', 'Berry Gradient'],
            hair: ['Sleek High Bun', 'Deep Side Part', 'Polished Straight']
        },
        2: { // Tuesday  
            name: 'Mint & Green Mix',
            desc: 'Fresh, clean, and effortlessly chic. Mint and sage dominate today\'s aesthetic.',
            nail: ['Mint Marble', 'Sage French Tip', 'Emerald Accent'],
            hair: ['Loose Mermaid Waves', 'Dutch Braids', 'Textured Lob']
        },
        3: { // Wednesday
            name: 'Nude Elegance',
            desc: 'Subtle, sophisticated, timeless. The beauty of natural tones perfected.',
            nail: ['Barely There Pink', 'Nude Chrome', 'Blush Marble'],
            hair: ['Sleek Low Bun', 'Center Part Straight', 'Classic French Twist']
        },
        4: { // Thursday
            name: 'Lavender Dream',
            desc: 'Soft purple hues bring a dreamy, editorial quality to today\'s beauty looks.',
            nail: ['Lavender Chrome', 'Purple Haze', 'Lilac Gradient'],
            hair: ['Soft Hollywood Waves', 'Pinned Romantic Updo', 'Loose Side Braid']
        },
        5: { // Friday
            name: 'Bold Blue Pulse',
            desc: 'Oceanic, electric, confident. Blue tones make a statement this Friday.',
            nail: ['Navy Marble', 'Cobalt Accent', 'Blue French Tip'],
            hair: ['Sleek Wet Look', 'Structured Ponytail', 'Architectural Updo']
        },
        6: { // Saturday
            name: 'White & Minimal',
            desc: 'Clean lines, pristine whites, and architectural minimalism define today\'s aesthetic.',
            nail: ['White French Tip', 'Pearl Chrome', 'Minimal Line Art'],
            hair: ['Sleek Center Part', 'Low Sleek Ponytail', 'Geometric Bun']
        }
    },
    
    // Daily Shop Items (rotates with day)
    dailyShopItems: [
        { name: 'Premium 3-in-1 Ceramic Curling Wand Set', price: 'Rs. 2,499', was: 'Rs. 3,999', tag: 'Premium', search: 'curling+wand+set+ceramic' },
        { name: 'Glossy Cherry Red Polish & Charm Kit', price: 'Rs. 499', was: 'Rs. 899', tag: 'Bestseller', search: 'cherry+red+nail+polish+kit' },
        { name: 'Ultra-Fine Holographic Nail Art Chrome Powder', price: 'Rs. 349', was: 'Rs. 599', tag: 'New', search: 'holographic+nail+chrome+powder' },
        { name: 'Cosmetic-Grade Faux Freckle Pen Set', price: 'Rs. 899', was: 'Rs. 1,499', tag: 'Trending', search: 'faux+freckle+pen+set' },
        { name: 'Silk Pillowcase Set — 22 Momme', price: 'Rs. 1,299', was: 'Rs. 2,199', tag: 'Essentials', search: 'silk+pillowcase+22+momme' },
        { name: 'Professional Gel Polish Set — 12 Colors', price: 'Rs. 1,899', was: 'Rs. 3,499', tag: 'Bundle', search: 'gel+polish+set+12+colors' },
        { name: 'Rose Quartz Gua Sha Facial Tool', price: 'Rs. 699', was: 'Rs. 1,199', tag: 'Wellness', search: 'rose+quartz+gua+sha+set' }
    ]
};

/**
 * Main entry point — call this on page load
 */
function initDailyTrends() {
    const today = new Date().getDay();
    const cached = getCachedTrends();
    
    if (cached && !isCacheExpired()) {
        console.log('[Trends] Using cached trends from', new Date(cached.timestamp).toLocaleString());
        applyTrends(cached.data, today);
    } else {
        fetchDailyPinterestTrends(today).then(trends => {
            applyTrends(trends, today);
            cacheTrends(trends);
        }).catch(() => {
            // Fallback to curated content
            const fallback = getCuratedFallback(today);
            applyTrends(fallback, today);
            cacheTrends(fallback);
        });
    }
    
    // Refresh daily at midnight
    scheduleMidnightRefresh();
}

/**
 * Attempt to fetch from Pinterest RSS/API
 * Falls back gracefully if no credentials or API fails
 */
async function fetchDailyPinterestTrends(dayIndex) {
    // If no Pinterest token, skip API call entirely
    if (!TRENDS_CONFIG.pinterestAccessToken) {
        console.log('[Trends] No Pinterest token — using curated fallback');
        throw new Error('No Pinterest credentials');
    }
    
    try {
        // Try Pinterest API
        const response = await fetch(
            `https://api.pinterest.com/v5/boards/${TRENDS_CONFIG.pinterestBoardId}/pins`,
            {
                headers: {
                    'Authorization': `Bearer ${TRENDS_CONFIG.pinterestAccessToken}`,
                    'Accept': 'application/json'
                }
            }
        );
        
        if (!response.ok) {
            throw new Error(`Pinterest API error: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('[Trends] Pinterest data fetched:', data);
        
        // Transform Pinterest data to our format
        return transformPinterestData(data, dayIndex);
        
    } catch (error) {
        console.warn('[Trends] Pinterest fetch failed, using fallback:', error.message);
        throw error; // Will trigger fallback in initDailyTrends
    }
}

/**
 * Transform Pinterest API response to our trends format
 */
function transformPinterestData(pinterestData, dayIndex) {
    // If Pinterest returns pins, select based on day of week
    const pins = pinterestData.items || pinterestData.data || [];
    const todayPins = pins.filter((_, i) => i % 7 === dayIndex);
    
    return {
        nailArt: todayPins.slice(0, 3).map(pin => ({
            name: pin.name || pin.title || 'Trending Style',
            desc: pin.description || 'Today\'s top nail art direction'
        })),
        hair: todayPins.slice(3, 6).map(pin => ({
            name: pin.name || pin.title || 'Trending Style', 
            desc: pin.description || 'Today\'s top hair direction'
        })),
        shopItems: TRENDS_CONFIG.dailyShopItems.slice(0, 4),
        timestamp: Date.now()
    };
}

/**
 * Get curated fallback content based on day
 */
function getCuratedFallback(dayIndex) {
    const aesthetic = TRENDS_CONFIG.dailyAesthetics[dayIndex];
    return {
        nailArt: [
            { name: aesthetic.nail[0], desc: aesthetic.desc },
            { name: aesthetic.nail[1], desc: 'A fresh take on the trend' },
            { name: aesthetic.nail[2], desc: 'Modern classic' }
        ],
        hair: [
            { name: aesthetic.hair[0], desc: aesthetic.desc },
            { name: aesthetic.hair[1], desc: 'Refined elegance' },
            { name: aesthetic.hair[2], desc: 'Statement making' }
        ],
        shopItems: TRENDS_CONFIG.dailyShopItems.slice(0, 4),
        timestamp: Date.now()
    };
}

/**
 * Apply trends data to the DOM
 */
function applyTrends(trends, dayIndex) {
    // Update Nail Art modules
    const nailEls = ['nail-main', 'nail-2', 'nail-3'];
    nailEls.forEach((id, i) => {
        const el = document.getElementById(id);
        if (el && trends.nailArt[i]) {
            const nameEl = el.querySelector('.module-name') || el;
            const nameEl2 = el.querySelectorAll('.module-name');
            if (nameEl2.length > 1) {
                nameEl2[1].textContent = trends.nailArt[i].name;
            } else {
                // Find or create name element
                let name = el.querySelector('[class*="module-name"]');
                if (!name) {
                    const spans = el.querySelectorAll('span');
                    if (spans.length >= 2) spans[1].textContent = trends.nailArt[i].name;
                }
            }
        }
    });
    
    // Update Hair modules
    const hairEls = ['hair-main', 'hair-2', 'hair-3'];
    hairEls.forEach((id, i) => {
        const el = document.getElementById(id);
        if (el && trends.hair[i]) {
            const nameEl2 = el.querySelectorAll('.module-name');
            if (nameEl2.length > 1) {
                nameEl2[1].textContent = trends.hair[i].name;
            }
        }
    });
    
    // Update main module title/name
    const mainNailCat = document.getElementById('nail-main-cat');
    const mainNailName = document.getElementById('nail-main-name');
    const mainNailDesc = document.getElementById('nail-main-desc');
    if (mainNailName && trends.nailArt[0]) {
        mainNailName.textContent = trends.nailArt[0].name;
        if (mainNailDesc) mainNailDesc.textContent = trends.nailArt[0].desc;
    }
    
    const mainHairCat = document.getElementById('hair-main-cat');
    const mainHairName = document.getElementById('hair-main-name');
    const mainHairDesc = document.getElementById('hair-main-desc');
    if (mainHairName && trends.hair[0]) {
        mainHairName.textContent = trends.hair[0].name;
        if (mainHairDesc) mainHairDesc.textContent = trends.hair[0].desc;
    }
    
    // Update Daily Trend Banner
    const aesthetic = TRENDS_CONFIG.dailyAesthetics[dayIndex];
    const trendDay = document.getElementById('trend-day-label');
    const trendTitle = document.getElementById('trend-title');
    const trendDesc = document.getElementById('trend-desc');
    if (trendTitle) trendTitle.textContent = aesthetic.name;
    if (trendDesc) trendDesc.textContent = aesthetic.desc;
    if (trendDay) trendDay.textContent = getDayLabel(dayIndex) + "'s Vibe";
    
    // Update Day Rotator
    const dayRotator = document.getElementById('day-rotator');
    if (dayRotator) dayRotator.textContent = getDayLabel(dayIndex) + ' Mood';
    
    console.log('[Trends] Applied successfully for', getDayLabel(dayIndex));
}

/**
 * Get day name from index
 */
function getDayLabel(index) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[index];
}

/**
 * Cache management
 */
function getCachedTrends() {
    try {
        const cached = localStorage.getItem(TRENDS_CONFIG.STORAGE_KEY);
        return cached ? JSON.parse(cached) : null;
    } catch (e) {
        return null;
    }
}

function cacheTrends(data) {
    try {
        localStorage.setItem(TRENDS_CONFIG.STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
        console.warn('[Trends] Could not cache trends:', e);
    }
}

function isCacheExpired() {
    const cached = getCachedTrends();
    if (!cached) return true;
    return Date.now() - cached.data.timestamp > TRENDS_CONFIG.CACHE_DURATION;
}

/**
 * Schedule refresh at midnight
 */
function scheduleMidnightRefresh() {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setDate(midnight.getDate() + 1);
    midnight.setHours(0, 0, 0, 0);
    
    const msUntilMidnight = midnight - now;
    
    setTimeout(() => {
        initDailyTrends(); // Refresh
        scheduleMidnightRefresh(); // Reschedule
    }, msUntilMidnight);
    
    console.log(`[Trends] Next refresh scheduled in ${Math.round(msUntilMidnight / 1000 / 60)} minutes`);
}

/**
 * Force refresh — call this to manually update
 */
function forceRefreshTrends() {
    localStorage.removeItem(TRENDS_CONFIG.STORAGE_KEY);
    initDailyTrends();
}

// Expose to window for debugging
window.curatedClosetTrends = {
    refresh: forceRefreshTrends,
    config: TRENDS_CONFIG
};

// Auto-init on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDailyTrends);
} else {
    initDailyTrends();
}