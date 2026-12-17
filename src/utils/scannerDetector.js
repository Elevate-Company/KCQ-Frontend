/**
 * Utility for detecting and handling QR code scanner input
 */
import React from 'react';

// Configuration for scanner detection
const SCANNER_CONFIG = {
  // Maximum time between keystrokes to be considered scanner input (milliseconds).
  // People type slower than this; slower scanners still work because their Enter submits the form.
  maxTimeBetweenChars: 50,
  
  // Time to wait after last character before processing (milliseconds)
  completionDelay: 500,
  
  // Minimum length of a QR code to be considered valid
  minLength: 5,
  
  // Characters that might appear at the start/end of scanner input to be trimmed
  trimChars: ['\r', '\n', '\t', ' '],
};

/**
 * Creates a detector for QR code scanner input
 * @param {Function} onScanComplete - Callback when a complete QR code is detected
 * @param {Function} onScanStart - Optional callback when scanning starts
 * @param {Function} onScanError - Optional callback when scan errors occur
 * @param {Object} config - Optional configuration
 * @returns {Object} - Scanner detector controller
 */
export function createScannerDetector(onScanComplete, onScanStart, onScanError, config = {}) {
  // Merge default config with provided config
  const scannerConfig = { ...SCANNER_CONFIG, ...config };
  
  // State variables
  let buffer = '';
  let lastCharTime = 0;
  let timeoutId = null;
  let isScanning = false;
  
  // Process a complete scan
  const processScan = () => {
    // Clean up the scanned value
    let code = buffer.trim();
    
    // Remove any unwanted chars
    scannerConfig.trimChars.forEach(char => {
      code = code.replace(new RegExp(char, 'g'), '');
    });
    
    // Reset state
    buffer = '';
    isScanning = false;
    
    // Validate length
    if (code.length < scannerConfig.minLength) {
      if (onScanError) {
        onScanError(`QR code too short: ${code}`);
      }
      return;
    }
    
    // Call the completion callback
    if (onScanComplete) {
      onScanComplete(code);
    }
  };
  
  // Handler for keydown events
  const handleKeyDown = (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;

    if (event.key === 'Enter') {
      // After a scan, Enter ends it. After typing by hand, the form handles Enter.
      if (isScanning) {
        event.preventDefault();
        clearTimeout(timeoutId);
        processScan();
      }
      buffer = '';
      return;
    }

    // Only process printable characters
    if (event.key.length !== 1) return;

    // event.timeStamp is when the key was pressed, even if the page was busy
    const isFast = event.timeStamp - lastCharTime < scannerConfig.maxTimeBetweenChars;
    lastCharTime = event.timeStamp;
    // A pause means typing by hand, or the start of a new scan
    buffer = isFast || isScanning ? buffer + event.key : event.key;

    // Only a run of fast characters is a scan
    if (!isScanning && buffer.length >= scannerConfig.minLength) {
      isScanning = true;
      if (onScanStart) {
        onScanStart();
      }
    }

    // Some scanners don't send Enter: finish when the characters stop
    if (isScanning) {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(processScan, scannerConfig.completionDelay);
    }
  };
  
  // Initialization function
  const init = () => {
    document.addEventListener('keydown', handleKeyDown);
  };
  
  // Cleanup function
  const destroy = () => {
    document.removeEventListener('keydown', handleKeyDown);
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  };
  
  // Return the controller
  return {
    init,
    destroy,
    isScanning: () => isScanning,
  };
}

/**
 * Hook for using scanner detector in React components
 * @param {Function} onScanComplete - Callback when a complete QR code is detected
 * @param {Function} onScanStart - Optional callback when scanning starts
 * @param {Function} onScanError - Optional callback when scan errors occur
 * @param {Object} config - Optional configuration
 * @returns {Object} - Scanner detector controller
 */
export function useScannerDetector(onScanComplete, onScanStart, onScanError, config = {}) {
  const detectorRef = React.useRef(null);
  
  React.useEffect(() => {
    // Create and initialize the detector
    detectorRef.current = createScannerDetector(
      onScanComplete, 
      onScanStart, 
      onScanError, 
      config
    );
    
    detectorRef.current.init();
    
    // Clean up on unmount
    return () => {
      if (detectorRef.current) {
        detectorRef.current.destroy();
      }
    };
  }, [onScanComplete, onScanStart, onScanError, config]);
  
  // Return the current detector
  return detectorRef.current;
}

export default {
  createScannerDetector,
  useScannerDetector
}; 