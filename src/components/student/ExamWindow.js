import React, { useState, useEffect, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import Webcam from 'react-webcam';
import * as tf from '@tensorflow/tfjs';
import * as posenet from '@tensorflow-models/posenet';
import axios from 'axios';
import generateExamReport from './generateExamReport';
import './ExamWindow.css';

const TabSwitchDetector = ({ onTabSwitch, active }) => {
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && active) onTabSwitch();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [onTabSwitch, active]);

  return null;
};

const ExamTimer = ({ endDate, onTimeEnd }) => {
  const calculateRemaining = () => Math.max(0, Math.floor((new Date(endDate) - new Date()) / 1000));
  const [remainingSeconds, setRemainingSeconds] = useState(calculateRemaining());
  const timerRef = useRef(null);
  const hasCalledTimeEnd = useRef(false);

  useEffect(() => {
    console.log(`Timer initialized for exam end date: ${endDate}`);

    const initialRemaining = calculateRemaining();
    if (initialRemaining <= 0) {
      console.warn('Exam time has already ended, triggering onTimeEnd');
      if (!hasCalledTimeEnd.current) {
        hasCalledTimeEnd.current = true;
        onTimeEnd();
      }
      return;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    timerRef.current = setInterval(() => {
      const newRemaining = calculateRemaining();
      setRemainingSeconds(newRemaining);
      if (newRemaining <= 0) {
        clearInterval(timerRef.current);
        console.log('Exam timer ended');
        if (!hasCalledTimeEnd.current) {
          hasCalledTimeEnd.current = true;
          onTimeEnd();
        }
      }
      console.log(`Exam timer: ${newRemaining} seconds remaining`);
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        console.log('Exam timer cleared');
      }
    };
  }, [endDate, onTimeEnd]);

  const formatTime = (seconds) => {
    if (seconds <= 0) return 'Time Up';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else if (mins > 0) {
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${secs}s`;
    }
  };

  return <span>{formatTime(remainingSeconds)}</span>;
};

const BodyDetection = ({ webcamRef, onDetectionAlert, active }) => {
  const [alerts, setAlerts] = useState([]);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const posenetModelRef = useRef(null);
  const [faceVisible, setFaceVisible] = useState(false);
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
        onDetectionAlert('Failed to load body detection model', false, false, 0);
      }
    };

    loadPosenet();
  }, [onDetectionAlert]);

  useEffect(() => {
    let interval;

    const runDetection = async () => {
      if (!webcamRef.current || !webcamRef.current.video || !posenetModelRef.current) return;

      const video = webcamRef.current.video;
      if (video.readyState !== 4) return;

      try {
        const poses = await posenetModelRef.current.estimatePoses(video, {
          flipHorizontal: false,
          maxDetections: 5,
          scoreThreshold: 0.5,
        });

        const time = new Date().toLocaleTimeString();
        let currentFaceCount = 0;
        let validPoses = [];

        poses.forEach((pose) => {
          const validKeypoints = pose.keypoints.filter((kp) => kp.score > 0.7).length;
          if (validKeypoints >= 3) {
            validPoses.push(pose);
            const nose = pose.keypoints.find((kp) => kp.part === 'nose' && kp.score > 0.8);
            const leftEye = pose.keypoints.find((kp) => kp.part === 'leftEye' && kp.score > 0.7);
            const rightEye = pose.keypoints.find((kp) => kp.part === 'rightEye' && kp.score > 0.7);
            if (nose && (leftEye || rightEye)) currentFaceCount++;
          }
        });

        setFaceCount(currentFaceCount);
        const faceDetected = currentFaceCount > 0;
        setFaceVisible(faceDetected);

        const multipleBodiesNow = validPoses.length > 1;
        if (multipleBodiesNow) consecutiveMultipleDetections.current++;
        else consecutiveMultipleDetections.current = 0;

        const confirmedMultipleBodies = consecutiveMultipleDetections.current >= 2;
        setMultipleBodiesDetected(confirmedMultipleBodies);

        if (validPoses.length === 0) {
          const alertMsg = `No body detected - ${time}`;
          setAlerts((prev) => [...prev, alertMsg]);
          onDetectionAlert('No body detected', false, false, 0);
        } else if (confirmedMultipleBodies) {
          const alertMsg = `Multiple bodies detected (${validPoses.length} bodies, ${currentFaceCount} faces) - ${time}`;
          setAlerts((prev) => [...prev, alertMsg]);
          onDetectionAlert('Multiple bodies detected', true, faceDetected, currentFaceCount);
        } else {
          if (!faceDetected) {
            const alertMsg = `Face not properly visible - ${time}`;
            setAlerts((prev) => [...prev, alertMsg]);
            onDetectionAlert('Face not detected', false, false, 0);
          } else {
            const alertMsg = `Body detected (${currentFaceCount} face${currentFaceCount > 1 ? 's' : ''}) - ${time}`;
            setAlerts((prev) => [...prev, alertMsg]);
            onDetectionAlert(`Body detected (${currentFaceCount} face${currentFaceCount > 1 ? 's' : ''})`, false, true, currentFaceCount);
          }
        }
      } catch (error) {
        console.error('Body detection error:', error);
        const time = new Date().toLocaleTimeString();
        const alertMsg = `Detection error - ${time}`;
        setAlerts((prev) => [...prev, alertMsg]);
        onDetectionAlert('Detection error', false, false, 0);
      }
    };

    if (modelsLoaded && active) interval = setInterval(runDetection, 3000);
    return () => clearInterval(interval);
  }, [modelsLoaded, webcamRef, onDetectionAlert, active]);

  return (
    <div className="body-detection">
      <h4>Body Detection</h4>
      <div className="detection-status">
        Status: {active ? '🟢 Active' : '🔴 Inactive'}<br />
        Models: {modelsLoaded ? '✅ Loaded' : '⏳ Loading...'}<br />
        Face: {faceVisible ? `✅ Visible (${faceCount})` : '❌ Not Visible'}<br />
        Multiple Bodies: {multipleBodiesDetected ? '⚠️ Detected' : '✅ Normal'}
      </div>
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

const ExamWindow = () => {
  const { examId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const uid = queryParams.get('uid') || localStorage.getItem('uid');

  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState({});
  const [uploadedFiles, setUploadedFiles] = useState({});
  const [examStarted, setExamStarted] = useState(false);
  const [examEnded, setExamEnded] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(true);
  const [showVerification, setShowVerification] = useState(false);
  const [showStartScreen, setShowStartScreen] = useState(false);
  const [showFinalUploadScreen, setShowFinalUploadScreen] = useState(false);
  const [violations, setViolations] = useState({
    noFaceDetected: 0,
    multipleBodies: 0,
    tabSwitched: 0,
    copyPasteAttempted: 0,
    voiceDetected: 0,
  });
  const [bodyDetectionAlerts, setBodyDetectionAlerts] = useState([]);
  const [warningMessage, setWarningMessage] = useState('');
  const [showWarning, setShowWarning] = useState(false);
  const [bodyVisible, setBodyVisible] = useState(false);
  const [showBlackScreen, setShowBlackScreen] = useState(false);
  const [faceVisible, setFaceVisible] = useState(false);
  const [verificationPhoto, setVerificationPhoto] = useState(null);
  const [wordCounts, setWordCounts] = useState({});
  const [faceCount, setFaceCount] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastFaceDetectionTime, setLastFaceDetectionTime] = useState(null);
  const [multipleBodiesDetected, setMultipleBodiesDetected] = useState(false);
  const [examStartTime, setExamStartTime] = useState(null);
  const [examEndTime, setExamEndTime] = useState(null);
  const [uploadedFileUrls, setUploadedFileUrls] = useState({});
  const [finalUploadTimer, setFinalUploadTimer] = useState(null);
  const [tabSwitchTimestamps, setTabSwitchTimestamps] = useState([]);
  const [uploadingFiles, setUploadingFiles] = useState({});

  const webcamRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const voiceDetectionInterval = useRef(null);
  const mediaStreamRef = useRef(null);
  const fileInputRef = useRef(null);
  const warningTimeout = useRef(null);
  const questionRef = useRef(null);
  const optionsRef = useRef([]);
  const finalUploadTimerRef = useRef(null);
  const autoSaveIntervalRef = useRef(null);

  // Auto-save answers to server
  const autoSaveAnswer = async () => {
    try {
      const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/save-answers`, {
        uid,
        userAnswers,
        uploadedFileUrls,
      });
      console.log('Answers auto-saved:', response.data);
    } catch (error) {
      console.error('Error auto-saving answers:', error);
      setWarningMessage('Failed to auto-save answers. Please ensure connectivity.');
      setShowWarning(true);
    }
  };

  // Periodic auto-save every 30 seconds
  useEffect(() => {
    if (examStarted && !examEnded) {
      autoSaveIntervalRef.current = setInterval(() => {
        if (Object.keys(userAnswers).length > 0 || Object.keys(uploadedFileUrls).length > 0) {
          autoSaveAnswer();
        }
      }, 30000); // Save every 30 seconds
    }
    return () => {
      if (autoSaveIntervalRef.current) clearInterval(autoSaveIntervalRef.current);
    };
  }, [examStarted, examEnded, userAnswers, uploadedFileUrls]);

  // Strict reload prevention with alert
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (!examEnded) {
        e.preventDefault();
        alert('Unable to reload. Reloading is not allowed during the exam.');
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [examEnded]);

  // Block reload shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!examEnded) {
        if (
          e.key === 'F5' ||
          ((e.ctrlKey || e.metaKey) && (e.key === 'r' || e.key === 'R')) ||
          ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'r' || e.key === 'R'))
        ) {
          e.preventDefault();
          e.stopPropagation();
          alert('Unable to reload. Reloading is not allowed during the exam.');
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [examEnded]);

  useEffect(() => {
    const checkExamStatus = async () => {
      try {
        const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}`, {
          params: { uid },
        });
        const { completed, isExamOver } = response.data;
        if (completed) {
          setError('This exam has already been completed.');
          setTimeout(() => navigate('/student/exams', { replace: true }), 3000);
          return;
        }
        if (isExamOver) {
          setError('This exam has ended and cannot be attended.');
          setTimeout(() => navigate('/student/exams', { replace: true }), 3000);
          return;
        }
      } catch (err) {
        console.error('Error checking exam status:', err);
        setError(err.response?.data?.error || 'Failed to load exam status.');
        setTimeout(() => navigate('/student/exams', { replace: true }), 3000);
      }
    };

    if (examId && uid) {
      checkExamStatus();
    } else {
      console.log('Missing examId or uid, redirecting to /student/exams');
      navigate('/student/exams', { replace: true });
      setError('Invalid exam ID or user ID.');
      setLoading(false);
    }
  }, [examId, uid, navigate]);

  useEffect(() => {

    const fetchExamDetails = async () => {
      try {
        console.log(`Fetching exam details for examId: ${examId}, uid: ${uid}`);
        setLoading(true);
        const examResponse = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams`, {
          params: { uid },
        });
        const examData = examResponse.data.find((e) => e._id === examId);
        if (!examData) {
          throw new Error('Exam not found.');
        }
        setExam(examData);
        setFinalUploadTimer(examData.uploadDuration * 60);

        const questionsResponse = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/questions`, {
          params: { uid },
        });
        const transformedQuestions = questionsResponse.data.map((q, index) => {
          return {
            id: q._id,
            type: q.type,
            text: q.description || 'No question text available',
            options: q.options || [],
            fileUrl: q.fileUrl || null,
            fileTypesAllowed: q.fileTypesAllowed || {
              pdf: true,
              doc: false,
              docx: false,
              jpg: true,
              png: true,
            },
            originalIndex: index + 1,
          };
        });
        console.log('Transformed questions:', transformedQuestions);
        if (transformedQuestions.length === 0) {
          throw new Error('No questions found for this exam.');
        }
        setQuestions(transformedQuestions);

        // Fetch saved answers
        try {
          const savedAnswersResponse = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/saved-answers/${uid}`);
          const { userAnswers: savedUserAnswers, uploadedFileUrls: savedFileUrls } = savedAnswersResponse.data;
          if (savedUserAnswers) {
            setUserAnswers(savedUserAnswers);
            console.log('Loaded saved answers:', savedUserAnswers);
          }
          if (savedFileUrls) {
            setUploadedFileUrls(savedFileUrls);
            console.log('Loaded saved file URLs:', savedFileUrls);
          }
        } catch (error) {
          console.warn('No saved answers found or error fetching saved answers:', error);
        }

        setLoading(false);
      } catch (err) {
        console.error('Error fetching exam details or questions:', err);
        setError(err.response?.data?.error || 'Failed to load exam. Please try again.');
        setLoading(false);
        setTimeout(() => navigate('/student/exams', { replace: true }), 3000);
      }
    };

    if (examId && uid) {
      fetchExamDetails();
    }
  }, [examId, uid, navigate]);

  useEffect(() => {
    const handleCopy = (e) => {
      if (examStarted) {
        e.preventDefault();
        handleCopyPasteViolation('copy');
      }
    };

    const handleContextMenu = (e) => {
      if (examStarted) {
        e.preventDefault();
      }
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('contextmenu', handleContextMenu);

    if (questionRef.current) {
      questionRef.current.addEventListener('copy', handleCopy);
      questionRef.current.addEventListener('contextmenu', handleContextMenu);
    }

    optionsRef.current.forEach((option) => {
      if (option) {
        option.addEventListener('copy', handleCopy);
        option.addEventListener('contextmenu', handleContextMenu);
      }
    });

    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('contextmenu', handleContextMenu);
      if (questionRef.current) {
        questionRef.current.removeEventListener('copy', handleCopy);
        questionRef.current.removeEventListener('contextmenu', handleContextMenu);
      }
      optionsRef.current.forEach((option) => {
        if (option) {
          option.removeEventListener('copy', handleCopy);
          option.removeEventListener('contextmenu', handleContextMenu);
        }
      });
    };
  }, [examStarted]);

  useEffect(() => {
    if (showFinalUploadScreen) {
      finalUploadTimerRef.current = setInterval(() => {
        setFinalUploadTimer((prev) => {
          if (prev <= 1) {
            clearInterval(finalUploadTimerRef.current);
            alert("Upload time is up. Submitting exam...");
            submitExam();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (finalUploadTimerRef.current) clearInterval(finalUploadTimerRef.current);
    };
  }, [showFinalUploadScreen]);

  const initAudioAnalysis = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      startVoiceDetection();
    } catch (error) {
      console.error('Error initializing audio:', error);
      setWarningMessage('Failed to initialize audio. Please ensure microphone access.');
      setShowWarning(true);
    }
  };

  const startVoiceDetection = () => {
    voiceDetectionInterval.current = setInterval(() => {
      const isSpeakingNow = Math.random() > 0.7;
      if (isSpeakingNow && !isSpeaking) {
        setViolations((prev) => {
          const newCount = prev.voiceDetected + 1;
          showWarningMessage(`Warning: Noise/voice detected (${newCount} warnings)`);
          return { ...prev, voiceDetected: newCount };
        });
        setIsSpeaking(true);
      } else if (!isSpeakingNow && isSpeaking) {
        setIsSpeaking(false);
      }
    }, 5000);
  };

  const clearIntervals = () => {
    if (voiceDetectionInterval.current) clearInterval(voiceDetectionInterval.current);
    if (warningTimeout.current) clearTimeout(warningTimeout.current);
    if (finalUploadTimerRef.current) clearInterval(finalUploadTimerRef.current);
    if (autoSaveIntervalRef.current) clearInterval(autoSaveIntervalRef.current);
  };

  const stopMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (webcamRef.current?.video?.srcObject) {
      webcamRef.current.video.srcObject.getTracks().forEach((track) => track.stop());
      webcamRef.current.video.srcObject = null;
    }
  };

  const handlePermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true,
      });
      mediaStreamRef.current = stream;
      if (webcamRef.current) webcamRef.current.video.srcObject = stream;
      setShowPermissionModal(false);
      setShowVerification(true);
      initAudioAnalysis();
    } catch (error) {
      console.error('Camera/mic access denied:', error);
      setWarningMessage('Camera/mic access denied. Exam cannot proceed.');
      setShowWarning(true);
      setTimeout(() => navigate('/student/exams', { replace: true }), 3000);
    }
  };

  const handleVerification = async () => {
    if (!webcamRef.current) {
      setWarningMessage('Webcam not ready. Please try again.');
      setShowWarning(true);
      return;
    }
    const photo = webcamRef.current.getScreenshot();
    setVerificationPhoto(photo);
    setShowVerification(false);
    setShowStartScreen(true);
  };

  const startExam = () => {
    if (questions.length === 0) {
      console.error('Cannot start exam: No questions loaded');
      setError('No questions available for this exam.');
      setTimeout(() => navigate('/student/exams', { replace: true }), 3000);
      return;
    }
    console.log('Starting exam with', questions.length, 'questions');
    setShowStartScreen(false);
    setExamStarted(true);
    setExamStartTime(new Date());
  };

  const handleBodyDetectionAlert = (message, isMultiple, isFaceVisible, facesCount = 0) => {
    const time = new Date().toLocaleTimeString();
    setBodyDetectionAlerts((prev) => [...prev, `${message} - ${time}`]);
    setFaceVisible(isFaceVisible);
    setMultipleBodiesDetected(isMultiple);
    setFaceCount(facesCount);

    if (isFaceVisible) setLastFaceDetectionTime(Date.now());

    if (isMultiple) {
      setViolations((prev) => {
        const newCount = prev.multipleBodies + 1;
        showWarningMessage(`Multiple people detected (${newCount} warnings)`);
        return { ...prev, multipleBodies: newCount };
      });
    } else if (message === 'No body detected' || message === 'Face not detected') {
      if (!lastFaceDetectionTime || Date.now() - lastFaceDetectionTime > 15000) {
        setViolations((prev) => {
          const newCount = prev.noFaceDetected + 1;
          showWarningMessage(`${message} (${newCount} warnings)`);
          return { ...prev, noFaceDetected: newCount };
        });
      }
    } else {
      setBodyVisible(message !== 'No body detected');
    }
  };

  const handleTabSwitch = () => {
    if (examStarted) {
      const timestamp = new Date().toLocaleTimeString();
      setViolations((prev) => {
        const newCount = prev.tabSwitched + 1;
        showWarningMessage(`Tab switch detected (${newCount} warnings)`);
        return { ...prev, tabSwitched: newCount };
      });
      setTabSwitchTimestamps((prev) => [...prev, timestamp]);
      setShowBlackScreen(true);
    }
  };

  const handleBlackScreenClick = () => {
    setShowBlackScreen(false);
  };

  const handleCopyPasteViolation = (type) => {
    setViolations((prev) => {
      const newCount = prev.copyPasteAttempted + 1;
      showWarningMessage(`Copy/paste attempt detected (${newCount} warnings)`);
      return { ...prev, copyPasteAttempted: newCount };
    });
  };

  const showWarningMessage = (message) => {
    setWarningMessage(message);
    setShowWarning(true);
    if (warningTimeout.current) clearTimeout(warningTimeout.current);
    warningTimeout.current = setTimeout(() => setShowWarning(false), 5000);
  };

  const submitExam = async () => {
    console.log('Submitting exam');
    clearIntervals();
    stopMediaStream();
    const endTime = new Date();
    setExamEndTime(endTime);
    await generatePDFReport({
      violations: { ...violations },
      userAnswers: { ...userAnswers },
      uploadedFiles: { ...uploadedFiles },
      uploadedFileUrls: { ...uploadedFileUrls },
      examStartTime,
      examEndTime: endTime,
      questions,
      wordCounts,
      examId,
      uid,
      tabSwitchTimestamps,
      verificationPhoto,
    });
    setExamEnded(true);
    alert("Exam completed successfully. You will be redirected shortly.");
    setTimeout(() => {
      navigate('/student/exams', { replace: true });
    }, 3000);
  };

  const handleAnswerSelect = (questionId, answer) => {
    console.log(`Selected answer for question ${questionId}: ${answer}`);
    setUserAnswers((prev) => {
      const updatedAnswers = { ...prev, [questionId]: answer };
      autoSaveAnswer(); // Auto-save on answer select
      return updatedAnswers;
    });
  };

  const handleDescriptiveAnswer = (questionId, answer) => {
    console.log(`Descriptive answer for question ${questionId}: ${answer.slice(0, 50)}...`);
    setUserAnswers((prev) => {
      const updatedAnswers = { ...prev, [questionId]: answer };
      autoSaveAnswer(); // Auto-save on descriptive answer change
      return updatedAnswers;
    });
    const words = answer.trim() ? answer.trim().split(/\s+/) : [];
    setWordCounts((prev) => ({ ...prev, [questionId]: words.length }));
  };

  const handleFileUpload = async (questionId, e) => {
    const file = e.target.files[0];
    if (file) {
      console.log(`File uploaded for question ${questionId}: ${file.name}`);
      setUploadingFiles((prev) => ({ ...prev, [questionId]: true }));
      const formData = new FormData();
      formData.append('file', file);
      formData.append('questionId', questionId);
      formData.append('examId', examId);
      formData.append('uid', uid);

      try {
        const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/exams/upload-file`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const { fileUrl } = response.data;
        console.log(`File uploaded successfully, URL: ${fileUrl}`);
        setUploadedFiles((prev) => ({ ...prev, [questionId]: file }));
        setUploadedFileUrls((prev) => {
          const updatedUrls = { ...prev, [questionId]: fileUrl };
          autoSaveAnswer(); // Auto-save on file upload
          return updatedUrls;
        });
        setUserAnswers((prev) => ({ ...prev, [questionId]: `File uploaded: View at ${fileUrl}` }));
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } catch (error) {
        console.error('File upload failed:', error);
        setWarningMessage(`Failed to upload file: ${error.message}`);
        setShowWarning(true);
      } finally {
        setUploadingFiles((prev) => ({ ...prev, [questionId]: false }));
      }
    }
  };

  const triggerFileInput = (questionId, allowedTypes) => {
    if (fileInputRef.current) {
      fileInputRef.current.setAttribute('data-question-id', questionId);
      const accept = Object.keys(allowedTypes)
        .filter((k) => allowedTypes[k])
        .map((k) => `.${k}`)
        .join(',');
      fileInputRef.current.setAttribute('accept', accept);
      fileInputRef.current.click();
    }
  };

  const moveToNextQuestion = () => {
    console.log(`moveToNextQuestion called. Current index: ${currentQuestionIndex}, Total questions: ${questions.length}`);
    
    if (questions.length === 0) {
      console.error('No questions available, cannot move to next');
      setError('No questions available for this exam.');
      setTimeout(() => navigate('/student/exams', { replace: true }), 3000);
      return;
    }
    
    if (currentQuestionIndex < questions.length - 1) {
      const nextIndex = currentQuestionIndex + 1;
      console.log(`Moving to question ${nextIndex + 1} of ${questions.length}`);
      setCurrentQuestionIndex(nextIndex);
    } else {
      console.log('Last question reached, prompting for finish confirmation');
      if (window.confirm("Are you sure you want to finish the exam? After clicking ok, you cannot attend the exam.")) {
        setExamStarted(false);
        stopMediaStream();
        clearIntervals();
        setWarningMessage('');
        setShowWarning(false);
        const hasFileQuestions = questions.some((q) => q.type === 'file');
        if (hasFileQuestions) {
          setShowFinalUploadScreen(true);
        } else {
          submitExam();
        }
      }
    }
  };

  const handleTimeEnd = () => {
    console.log('Exam time ended, transitioning to upload screen');
    alert("Exam time is up.");
    setExamStarted(false);
    stopMediaStream();
    clearIntervals();
    setWarningMessage('');
    setShowWarning(false);
    const hasFileQuestions = questions.some((q) => q.type === 'file');
    if (hasFileQuestions) {
      setShowFinalUploadScreen(true);
    } else {
      submitExam();
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const generatePDFReport = async (data) => {
    console.log('Generating PDF report:', data);
    const doc = generateExamReport(data);

    try {
      const pdfBlob = doc.output('blob');
      const formData = new FormData();
      formData.append('reportFile', pdfBlob, `exam_report_${examId}_${uid}.pdf`);
      formData.append('examId', examId);
      formData.append('uid', uid);
      formData.append('violations', JSON.stringify(data.violations));
      formData.append('totalViolations', Object.values(data.violations).reduce((a, b) => a + b, 0));
      formData.append('examStartTime', data.examStartTime.toISOString());
      formData.append('examEndTime', data.examEndTime.toISOString());
      formData.append('wordCounts', JSON.stringify(data.wordCounts || {}));
      formData.append('userAnswers', JSON.stringify(data.userAnswers || {}));
      formData.append('tabSwitchTimestamps', JSON.stringify(data.tabSwitchTimestamps || []));

      const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/report/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      console.log('PDF report uploaded to server:', response.data.reportUrl);
    } catch (error) {
      console.error('Failed to upload PDF report to server:', error);
    }
  };

  const renderFilePreview = (fileUrl) => {
    if (!fileUrl) return null;

    const urlParts = fileUrl.split('.');
    const extension = urlParts[urlParts.length - 1]?.toLowerCase();
    const isImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(extension);
    const isPDF = extension === 'pdf';

    if (isImage) {
      return (
        <div className="file-preview">
          <img
            src={fileUrl}
            alt="Question file preview"
            className="file-preview-image"
            style={{ maxWidth: '100%', maxHeight: '300px', objectFit: 'contain' }}
            onContextMenu={(e) => e.preventDefault()}
            onError={(e) => {
              console.error('Error loading image:', fileUrl);
              e.target.style.display = 'none';
            }}
          />
        </div>
      );
    } else if (isPDF) {
      return (
        <div className="file-preview">
          <iframe
            src={`${fileUrl}#toolbar=0&navpanes=0`}
            title="PDF Preview"
            className="file-preview-pdf"
            style={{
              width: '100%',
              height: '400px',
              border: '1px solid #ddd',
              backgroundColor: '#f5f5f5',
              overflow: 'auto' 
            }}
            onContextMenu={(e) => e.preventDefault()}
            onCopy={(e) => {
              e.preventDefault();
              handleCopyPasteViolation('copy');
            }}
            onError={(e) => {
              console.error('Error loading PDF:', fileUrl);
              e.target.style.display = 'none';
              const fallback = document.createElement('div');
              fallback.innerHTML = '<p>PDF preview not available. Please ensure the file is accessible.</p>';
              fallback.style.padding = '20px';
              e.target.parentNode.appendChild(fallback);
            }}
          />
        </div>
      );
    } else {
      return (
        <div className="file-preview">
          <div className="file-icon">
            <i className="fas fa-file" style={{ fontSize: '48px', color: '#ccc' }}></i>
            <p>Preview not available for this file type</p>
          </div>
        </div>
      );
    }
  };

  const fileQuestions = questions.map((q, idx) => ({ ...q, originalIndex: idx + 1 })).filter((q) => q.type === 'file');
  const allFilesUploaded = fileQuestions.every((question) => uploadedFileUrls[question.id]);

  if (loading) return <div>Loading exam questions...</div>;
  if (error) return <div>{error}</div>;

  if (showPermissionModal) {
    return (
      <div className="permission-modal">
        <div className="permission-content">
          <h2>Permission Request</h2>
          <p>This exam requires continuous access to your camera and microphone for proctoring.</p>
          <p><strong>Note:</strong> Reloading the page is not allowed during the exam.</p>
          <div className="permission-buttons">
            <button onClick={handlePermission} className="permission-button allow">
              Allow Access
            </button>
          </div>
          <div className="privacy-notice">
            <div>
              <strong>Proctoring Rules:</strong> The system will monitor and record:
              <ul>
                <li>Face visibility</li>
                <li>Presence of multiple people</li>
                <li>Tab/window switches</li>
                <li>Copy/paste attempts</li>
                <li>Voice/noise detection</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (showVerification) {
    return (
      <div className="permission-modal">
        <div className="permission-content">
          <h2>Identity Verification</h2>
          <p>Position yourself clearly in the camera view and click "Capture Verification Photo" to proceed.</p>
          <p><strong>Note:</strong> Reloading the page is not allowed during the exam.</p>
          <Webcam
            audio={false}
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            className="video-container"
            videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
          />
          <button onClick={handleVerification} className="permission-button allow">
            Capture Verification Photo
          </button>
        </div>
      </div>
    );
  }

  if (showStartScreen) {
    return (
      <div className="exam-container">
        <header className="exam-header">
          <h1>Online Exam Monitoring System</h1>
        </header>
        <main className="exam-main">
          <div className="exam-intro">
            <h2>Exam Instructions</h2>
            <ul>
              <li>Keep your face visible to the camera at all times</li>
              <li>Multiple people in view will be recorded as violations</li>
              <li>Tab/window switching is prohibited and will trigger warnings</li>
              <li>Copy/paste attempts are prohibited</li>
              <li>Reloading the page is not allowed</li>
              <li>The exam contains {questions.length} questions (descriptive or file questions)</li>
              <li>Total exam duration: {exam?.duration || 0} minutes</li>
              <li>After completing all questions, you will have {exam?.uploadDuration || 0} minutes to upload or modify files for all file-type questions</li>
              <li>Your answers are auto-saved periodically and can be retrieved if the exam is interrupted.</li>
            </ul>
            <p><strong>Note:</strong> Reloading the page is not allowed during the exam.</p>
            {verificationPhoto && (
              <div className="verification-photo">
                <h3>Verification Photo</h3>
                <img src={verificationPhoto} alt="Verification" style={{ width: '200px', height: '150px' }} />
              </div>
            )}
            <button onClick={startExam} className="start-button">
              Start Exam
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (showFinalUploadScreen) {
    return (
      <div className="exam-container">
        <header className="exam-header">
          <h1>Online Exam Monitoring System</h1>
          <div className="timer">
            <span>Upload Time Left: {formatTime(finalUploadTimer)}</span>
          </div>
        </header>
        <main className="exam-main">
          <div className="exam-modal">
            <div className="final-upload-section">
              <h2>Final File Upload</h2>
              <p>You have {exam?.uploadDuration || 0} minutes to upload or modify files for the following questions.</p>
              <p><strong>Note:</strong> Reloading the page is not allowed during the exam.</p>
              {fileQuestions.length > 0 ? (
                fileQuestions.map((question) => (
                  <div key={question.id} className="file-upload-item">
                    <h3>{question.text}</h3>
                    <div className="file-upload-section">
                      <button
                        onClick={() => triggerFileInput(question.id, question.fileTypesAllowed)}
                        className="upload-button"
                        disabled={uploadingFiles[question.id]}
                      >
                        {uploadingFiles[question.id] ? 'Uploading...' : (uploadedFileUrls[question.id] ? 'Change File' : 'Upload File')}
                      </button>
                      {uploadingFiles[question.id] && <div className="spinner"></div>}
                      {uploadedFileUrls[question.id] && (
                        <div className="file-info">
                          File Uploaded: <a href={uploadedFileUrls[question.id]} target="_blank" rel="noopener noreferrer">View File</a>
                        </div>
                      )}
                    </div>
                    <div className="allowed-file-types">
                      <small>
                        Allowed file types: {Object.keys(question.fileTypesAllowed)
                          .filter((key) => question.fileTypesAllowed[key])
                          .join(', ').toUpperCase()}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <p>No file-type questions available for upload.</p>
              )}
              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => handleFileUpload(fileInputRef.current.getAttribute('data-question-id'), e)}
                style={{ display: 'none' }}
              />
              <div className="question-navigation">
                <button
                  onClick={() => {
                    if (window.confirm("Are you sure you want to submit the exam?")) {
                      submitExam();
                    }
                  }}
                  className="nav-button next-button"
                  disabled={fileQuestions.length > 0 && !allFilesUploaded}
                >
                  Submit Exam
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (examEnded) {
    return (
      <div className="exam-container">
        <header className="exam-header">
          <h1>Online Exam Monitoring System</h1>
        </header>
        <main className="exam-main">
          <div className="exam-results">
            <h2 className="success">Exam Completed Successfully</h2>
            <div className="success-message">
              <p>Your exam has been submitted.</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex] || {};
  const currentAnswer = userAnswers[currentQuestion.id] || '';
  const currentWordCount = wordCounts[currentQuestion.id] || 0;

  return (
    <>
      {showBlackScreen && (
        <div className="black-screen" onClick={handleBlackScreenClick}>
          <div className="black-screen-content">
            <h2>Warning: Stay in the Exam Window</h2>
            <p>Tab switching or minimizing the window is not allowed during the exam.</p>
            <p>Click here to return to the exam.</p>
          </div>
        </div>
      )}
      <div className="exam-container">
        <header className="exam-header">
          <h1>Online Exam Monitoring System</h1>
          <div className="timer">
            <span>
              Time Left: <ExamTimer
                endDate={exam?.endDate}
                onTimeEnd={handleTimeEnd}
              />
            </span>
            <span>
              Question {currentQuestionIndex + 1} of {questions.length}
            </span>
          </div>
        </header>
        <main className="exam-main">
          <div className="exam-modal">
            <div className="exam-content">
              <div className="video-feed">
                <Webcam
                  audio={true}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  className="webcam-feed"
                  forceScreenshotSourceSize={true}
                  videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
                />
                {verificationPhoto && (
                  <div className="verification-photo">
                    <h4>Verification Photo</h4>
                    <img src={verificationPhoto} alt="Verification" style={{ width: '100px', height: '75px' }} />
                  </div>
                )}
                <div className="violation-counter">
                  Violations: {Object.values(violations).reduce((acc, val) => acc + val, 0)}
                </div>
                <div className="body-status">
                  {bodyVisible ? (
                    <span className="body-ok">✅ Body Detected</span>
                  ) : (
                    <span className="body-error">❌ No Body Visible</span>
                  )}
                  {faceVisible ? (
                    <span className="face-ok">✅ Face Visible ({faceCount})</span>
                  ) : (
                    <span className="face-error">❌ Face Not Visible</span>
                  )}
                  {multipleBodiesDetected && (
                    <span className="multiple-bodies">⚠ Multiple People Detected</span>
                  )}
                </div>
                <BodyDetection
                  webcamRef={webcamRef}
                  onDetectionAlert={handleBodyDetectionAlert}
                  active={examStarted}
                />
              </div>
              <div className="question-section">
                <h3
                  className="question-text"
                  ref={questionRef}
                  onCopy={(e) => e.preventDefault()}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {currentQuestion.text || 'No question text available'}
                </h3>
                {currentQuestion.fileUrl && (
                  <div className="question-file-preview">
                    {renderFilePreview(currentQuestion.fileUrl)}
                  </div>
                )}
                {currentQuestion.type === 'mcq' && (
                  <div className="options-list">
                    {currentQuestion.options.map((option, index) => (
                      <div
                        key={index}
                        className={`option ${currentAnswer === option ? 'selected' : ''}`}
                        onClick={() => handleAnswerSelect(currentQuestion.id, option)}
                        ref={(el) => (optionsRef.current[index] = el)}
                      >
                        {option}
                      </div>
                    ))}
                  </div>
                )}
                {currentQuestion.type === 'descriptive' ? (
                  <div className="descriptive-answer">
                    <textarea
                      value={currentAnswer}
                      onChange={(e) => handleDescriptiveAnswer(currentQuestion.id, e.target.value)}
                      onPaste={(e) => {
                        e.preventDefault();
                        handleCopyPasteViolation('paste');
                      }}
                      placeholder="Type your answer here..."
                      rows={8}
                      className="descriptive-textarea"
                    />
                    <div className="word-counter">
                      Words: {currentWordCount}
                    </div>
                  </div>
                ) : currentQuestion.type === 'file' ? (
                  <div className="descriptive-answer">
                    <p className="file-instruction">
                      You will upload your file for this question in the final upload phase after completing all questions.
                    </p>
                    {currentQuestion.fileTypesAllowed && (
                      <p>
                        Allowed file types: {Object.keys(currentQuestion.fileTypesAllowed)
                          .filter((k) => currentQuestion.fileTypesAllowed[k])
                          .join(', ').toUpperCase()}
                      </p>
                    )}
                  </div>
                ) : null}
                <div className="question-navigation">
                  {currentQuestionIndex > 0 && (
                    <button
                      onClick={() => setCurrentQuestionIndex((prev) => prev - 1)}
                      className="nav-button"
                    >
                      Previous
                    </button>
                  )}
                  <button
                    onClick={moveToNextQuestion}
                    className="nav-button next-button"
                  >
                    {currentQuestionIndex < questions.length - 1 ? 'Next' : 'Finish Exam'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
        {showWarning && (
          <div className="warning-modal">
            <div className="warning-content">
              <div className="warning-icon">⚠</div>
              <div className="warning-text">{warningMessage}</div>
            </div>
          </div>
        )}
        <TabSwitchDetector onTabSwitch={handleTabSwitch} active={examStarted} />
      </div>
    </>
  );
};

export default ExamWindow;