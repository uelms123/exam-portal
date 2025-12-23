import React, { useState, useEffect, useRef } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as posenet from '@tensorflow-models/posenet';

const BodyDetection = ({ webcamRef, onDetectionAlert }) => {
  const [detectionActive, setDetectionActive] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const posenetModelRef = useRef(null);
  const [faceVisible, setFaceVisible] = useState(false);
  const [lastDetectionTime, setLastDetectionTime] = useState(null);
  const [multipleBodiesDetected, setMultipleBodiesDetected] = useState(false);
  const [faceCount, setFaceCount] = useState(0);
  const consecutiveMultipleDetections = useRef(0);

  useEffect(() => {
    const loadPosenet = async () => {
      try {
        await tf.ready();
        const model = await posenet.load({
          architecture: 'MobileNetV1',
          outputStride: 16,
          inputResolution: { width: 640, height: 480 },
          multiplier: 0.75,
        });
        posenetModelRef.current = model;
        setModelsLoaded(true);
      } catch (err) {
        console.error('Error loading PoseNet model:', err);
        setAlerts((prev) => [...prev, 'Failed to load body detection model']);
        onDetectionAlert('Failed to load body detection model', false, false);
      }
    };

    loadPosenet();
  }, [onDetectionAlert]);

  useEffect(() => {
    let interval;
    let noFaceWarningGiven = false;
    let multipleBodiesWarningGiven = false;

    const runDetection = async () => {
      if (!webcamRef.current || !webcamRef.current.video || !posenetModelRef.current) return;

      const video = webcamRef.current.video;

      if (video.readyState === 4) {
        try {
          const poses = await posenetModelRef.current.estimatePoses(video, {
            flipHorizontal: false,
            maxDetections: 5,
            scoreThreshold: 0.5,
          });

          setLastDetectionTime(Date.now());
          const time = new Date().toLocaleTimeString();

          // Count valid faces and check for multiple bodies
          let currentFaceCount = 0;
          let validPoses = [];
          
          poses.forEach(pose => {
            // A pose is valid if it has at least 3 keypoints with good confidence
            const validKeypoints = pose.keypoints.filter(kp => kp.score > 0.7).length;
            if (validKeypoints >= 3) {
              validPoses.push(pose);
              
              // Check for face components with higher confidence
              const nose = pose.keypoints.find(kp => kp.part === 'nose' && kp.score > 0.8);
              const leftEye = pose.keypoints.find(kp => kp.part === 'leftEye' && kp.score > 0.7);
              const rightEye = pose.keypoints.find(kp => kp.part === 'rightEye' && kp.score > 0.7);
              if (nose && (leftEye || rightEye)) {
                currentFaceCount++;
              }
            }
          });

          setFaceCount(currentFaceCount);
          const faceDetected = currentFaceCount > 0;
          setFaceVisible(faceDetected);

          // Multiple bodies detection logic (require at least 2 valid poses)
          const multipleBodiesNow = validPoses.length > 1;
          
          // Require consecutive detections to reduce false positives
          if (multipleBodiesNow) {
            consecutiveMultipleDetections.current++;
          } else {
            consecutiveMultipleDetections.current = 0;
          }

          // Only trigger warning after 2 consecutive detections
          const confirmedMultipleBodies = consecutiveMultipleDetections.current >= 2;
          setMultipleBodiesDetected(confirmedMultipleBodies);

          if (validPoses.length === 0) {
            if (!noFaceWarningGiven) {
              const alertMsg = `No body detected - ${time}`;
              setAlerts((prev) => [...prev, alertMsg]);
              onDetectionAlert('No body detected', false, false);
              noFaceWarningGiven = true;
              multipleBodiesWarningGiven = false;
            }
          } else if (confirmedMultipleBodies) {
            if (!multipleBodiesWarningGiven) {
              const alertMsg = `Multiple bodies detected (${validPoses.length} bodies, ${currentFaceCount} faces) - ${time}`;
              setAlerts((prev) => [...prev, alertMsg]);
              onDetectionAlert(`Multiple bodies detected (${currentFaceCount} faces)`, true, faceDetected);
              multipleBodiesWarningGiven = true;
              noFaceWarningGiven = false;
            }
          } else {
            if (currentFaceCount === 0) {
              if (!noFaceWarningGiven) {
                const alertMsg = `Face not properly visible - ${time}`;
                setAlerts((prev) => [...prev, alertMsg]);
                onDetectionAlert('Face not detected', false, false);
                noFaceWarningGiven = true;
                multipleBodiesWarningGiven = false;
              }
            } else {
              const alertMsg = `Body detected (${currentFaceCount} face${currentFaceCount > 1 ? 's' : ''}) - ${time}`;
              setAlerts((prev) => [...prev, alertMsg]);
              onDetectionAlert(`Body detected (${currentFaceCount} face${currentFaceCount > 1 ? 's' : ''})`, false, true);
              noFaceWarningGiven = false;
              multipleBodiesWarningGiven = false;
            }
          }
        } catch (error) {
          console.error('Body detection error:', error);
          const time = new Date().toLocaleTimeString();
          const alertMsg = `Detection error - ${time}`;
          setAlerts((prev) => [...prev, alertMsg]);
          onDetectionAlert('Detection error', false, false);
        }
      }
    };

    if (modelsLoaded && detectionActive) {
      interval = setInterval(runDetection, 3000); // Check every 3 seconds
    }

    return () => clearInterval(interval);
  }, [detectionActive, webcamRef, modelsLoaded, onDetectionAlert]);

  return (
    <div className="body-detection">
      <h4>Body Detection</h4>
      <div className="detection-status">
        Status: {detectionActive ? '🟢 Active' : '⏸️ Paused'}<br />
        Models: {modelsLoaded ? '✅ Loaded' : '⏳ Loading...'}<br />
        Face: {faceVisible ? `✅ Visible (${faceCount})` : '❌ Not Visible'}<br />
        Multiple Bodies: {multipleBodiesDetected ? '⚠️ Detected' : '✅ Normal'}
      </div>
      <button onClick={() => setDetectionActive((prev) => !prev)}>
        {detectionActive ? 'Pause Detection' : 'Resume Detection'}
      </button>
      {alerts.length > 0 && (
        <div className="alerts-container">
          <h5>Alerts:</h5>
          <ul>
            {alerts.slice(-5).map((alert, index) => (
              <li key={index}>{alert}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default BodyDetection;