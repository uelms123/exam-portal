import React, { useState, useEffect } from 'react';
import * as faceapi from 'face-api.js';

const FaceDetection = ({ webcamRef }) => {
  const [detectionActive, setDetectionActive] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [modelsLoaded, setModelsLoaded] = useState(false);

  useEffect(() => {
    // Load face-api.js models from /public/models
    const loadModels = async () => {
      const MODEL_URL = process.env.PUBLIC_URL + '/models';
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
        ]);
        setModelsLoaded(true);
        console.log('Face-api.js models loaded successfully');
      } catch (err) {
        console.error('Error loading face-api.js models:', err);
        setAlerts(prev => [...prev, 'Failed to load face detection models']);
      }
    };

    loadModels();
  }, []);

  useEffect(() => {
    let interval;

    const runDetection = async () => {
      if (!webcamRef.current || !webcamRef.current.video) return;

      const video = webcamRef.current.video;

      if (video.readyState === 4) {
        try {
          const detections = await faceapi
            .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks()
            .withFaceDescriptors();

          const time = new Date().toLocaleTimeString();

          if (detections.length === 0) {
            setAlerts(prev => [...prev, `Face not detected - ${time}`]);
          } else if (detections.length > 1) {
            setAlerts(prev => [...prev, `Multiple faces detected - ${time}`]);
          }
        } catch (error) {
          console.error('Face detection error:', error);
          setAlerts(prev => [...prev, `Detection error - ${new Date().toLocaleTimeString()}`]);
        }
      }
    };

    if (modelsLoaded && detectionActive) {
      interval = setInterval(runDetection, 5000);
    }

    return () => clearInterval(interval);
  }, [detectionActive, webcamRef, modelsLoaded]);

  return (
    <div className="face-detection">
      <h4>Face Detection</h4>
      <div className="detection-status">
        Status: {detectionActive ? '🟢 Active' : '⏸️ Paused'}<br />
        Models: {modelsLoaded ? '✅ Loaded' : '⏳ Loading...'}
      </div>

      <button onClick={() => setDetectionActive(prev => !prev)}>
        {detectionActive ? 'Pause Detection' : 'Resume Detection'}
      </button>

      {alerts.length > 0 && (
        <div className="alerts-container">
          <h5>Alerts:</h5>
          <ul>
            {alerts.map((alert, index) => (
              <li key={index}>{alert}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default FaceDetection;
