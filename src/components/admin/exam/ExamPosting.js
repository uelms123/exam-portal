import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './ExamCreation.css';

const ExamCreation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isEditMode = location.state && location.state.exam;
  const isViewMode = location.state && location.state.isView;
  const today = new Date().toISOString().split('T')[0];

  // Predefined list of exam title options
  const examTitleOptions = [
    { value: '', label: 'Select Exam Title' },
    { value: 'Mock Examination', label: 'Mock Examination' },
    { value: 'End Semester Examination', label: 'End Semester Examination' },
    { value: 'Supplement Examination', label: 'Supplement Examination' },
    { value: 'Special Supplement Examination', label: 'Special Supplement Examination' },
  ];

  const initialExamState = {
    title: '',
    class: '',
    startDate: '',
    startTimeHours: '',
    startTimeMinutes: '',
    endTimeHours: '',
    endTimeMinutes: '',
    duration: '',
    uploadDuration: '',
    questions: [],
  };

  const [exam, setExam] = useState(initialExamState);
  const [previousExam, setPreviousExam] = useState(null); // Store previous exam details
  const [selectedSchool, setSelectedSchool] = useState('');
  const [selectedProgram, setSelectedProgram] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [schools, setSchools] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState({
    type: 'mcq',
    description: '',
    options: [],
    file: null,
    filePreview: null,
    fileUrl: '',
    fileType: '',
    fileTypesAllowed: {
      pdf: true,
      doc: false,
      docx: false,
      jpg: true,
      png: true,
    },
  });

  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [success, setSuccess] = useState('');
  const [errors, setErrors] = useState({});
  const [timeError, setTimeError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Refs for input fields
  const titleRef = useRef(null);
  const schoolRef = useRef(null);
  const programRef = useRef(null);
  const batchRef = useRef(null);
  const startDateRef = useRef(null);
  const startTimeHoursRef = useRef(null);
  const startTimeMinutesRef = useRef(null);
  const endTimeHoursRef = useRef(null);
  const endTimeMinutesRef = useRef(null);
  const uploadDurationRef = useRef(null);
  const questionDescriptionRef = useRef(null);
  const optionRefs = useRef([]);
  const questionListPanelRef = useRef(null);

  // Initialize optionRefs array based on currentQuestion.options
  useEffect(() => {
    optionRefs.current = optionRefs.current.slice(0, currentQuestion.options.length);
  }, [currentQuestion.options]);

  // Initialize exam state for edit mode
  useEffect(() => {
    if (isEditMode) {
      const examData = location.state.exam;
      const startDateTime = new Date(examData.startDate);
      const endDateTime = new Date(examData.endDate);

      const questionsWithIds = examData.questions.map((q, index) => ({
        ...q,
        id: q._id || (Date.now() + index),
        fileUrl: q.fileUrl || '',
        fileType: q.fileType || '',
        description: q.description || q.text || '',
      }));

      const formatLocalDate = (dateObj) => {
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const day = String(dateObj.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const formatTimeTo24Hr = (dateObj) => {
        const hours = String(dateObj.getHours()).padStart(2, '0');
        const minutes = String(dateObj.getMinutes()).padStart(2, '0');
        return { hours, minutes };
      };

      const startTime = formatTimeTo24Hr(startDateTime);
      const endTime = formatTimeTo24Hr(endDateTime);

      setExam({
        ...examData,
        questions: questionsWithIds,
        startDate: formatLocalDate(startDateTime),
        startTimeHours: startTime.hours,
        startTimeMinutes: startTime.minutes,
        endTimeHours: endTime.hours,
        endTimeMinutes: endTime.minutes,
        class: examData.class?._id || examData.class || '',
        duration: examData.duration || '',
        uploadDuration: examData.uploadDuration || '',
      });

      // Set school, program, and batch for edit mode
      const classId = examData.class;
      let foundSchool = '';
      let foundProgram = '';
      let foundBatch = '';
      for (const school of schools) {
        for (const program of school.programs) {
          for (const semester of program.semesters) {
            if (semester._id === classId) {
              foundSchool = school._id;
              foundProgram = program._id;
              foundBatch = semester._id;
              break;
            }
          }
          if (foundBatch) break;
        }
        if (foundBatch) break;
      }
      setSelectedSchool(foundSchool);
      setSelectedProgram(foundProgram);
      setSelectedBatch(foundBatch);
    }
  }, [isEditMode, location.state, schools]);

  // Fetch schools
  useEffect(() => {
    const fetchSchools = async () => {
      try {
        const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/schools`, {
          timeout: 10000,
        });
        setSchools(response.data);
      } catch (err) {
        setErrors((prev) => ({ ...prev, general: 'Failed to fetch schools' }));
        console.error('Error fetching schools:', err.message);
      }
    };
    fetchSchools();
  }, []);

  // Calculate duration
  const calculateDuration = () => {
    const startHours = parseInt(exam.startTimeHours) || 0;
    const startMinutes = parseInt(exam.startTimeMinutes) || 0;
    const endHours = parseInt(exam.endTimeHours) || 0;
    const endMinutes = parseInt(exam.endTimeMinutes) || 0;

    if (!startHours && !startMinutes && !endHours && !endMinutes) {
      setTimeError('');
      return '';
    }

    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;

    if (endTotalMinutes <= startTotalMinutes) {
      setTimeError('End time must be after start time');
      return '';
    }

    setTimeError('');
    const diffMinutes = endTotalMinutes - startTotalMinutes;
    return diffMinutes > 0 ? diffMinutes : '';
  };

  useEffect(() => {
    const newDuration = calculateDuration();
    setExam((prev) => ({ ...prev, duration: newDuration }));
  }, [exam.startTimeHours, exam.startTimeMinutes, exam.endTimeHours, exam.endTimeMinutes]);

  const handleExamChange = (e) => {
    if (isViewMode) return;
    const { name, value } = e.target;
    setErrors((prev) => ({ ...prev, [name]: '', general: '' }));

    if (name === 'startDate') {
      setExam((prev) => ({ ...prev, [name]: value }));
    } else {
      let validatedValue = value;
      if (name.includes('Hours')) {
        validatedValue = Math.max(0, Math.min(23, parseInt(value) || 0)).toString().padStart(2, '0');
      } else if (name.includes('Minutes')) {
        validatedValue = Math.max(0, Math.min(59, parseInt(value) || 0)).toString().padStart(2, '0');
      }
      setExam((prev) => ({ ...prev, [name]: validatedValue }));
    }
  };

  const handleSchoolChange = (e) => {
    if (isViewMode) return;
    const value = e.target.value;
    setSelectedSchool(value);
    setSelectedProgram('');
    setSelectedBatch('');
    setExam((prev) => ({ ...prev, class: '' }));
    setErrors((prev) => ({ ...prev, school: '', program: '', batch: '', class: '' }));
  };

  const handleProgramChange = (e) => {
    if (isViewMode) return;
    const value = e.target.value;
    setSelectedProgram(value);
    setSelectedBatch('');
    setExam((prev) => ({ ...prev, class: '' }));
    setErrors((prev) => ({ ...prev, program: '', batch: '', class: '' }));
  };

  const handleBatchChange = (e) => {
    if (isViewMode) return;
    const value = e.target.value;
    setSelectedBatch(value);
    setExam((prev) => ({ ...prev, class: value }));
    setErrors((prev) => ({ ...prev, batch: '', class: '' }));
  };

  const handleQuestionTypeChange = (newType) => {
    if (isViewMode) return;
    setCurrentQuestion((prev) => ({
      ...prev,
      type: newType,
      options: newType === 'mcq' ? prev.options : [],
      file: newType === 'file' ? prev.file : null,
      filePreview: newType === 'file' ? prev.filePreview : null,
      fileUrl: newType === 'file' ? prev.fileUrl : '',
      fileType: newType === 'file' ? prev.fileType : '',
      fileTypesAllowed: newType === 'file' ? prev.fileTypesAllowed : {
        pdf: true,
        doc: false,
        docx: false,
        jpg: true,
        png: true,
      },
    }));
    setErrors((prev) => ({ ...prev, question: '' }));
  };

  const handleQuestionChange = (e) => {
    if (isViewMode) return;
    const { name, value, type, checked } = e.target;
    setErrors((prev) => ({ ...prev, question: '' }));
    setCurrentQuestion((prev) => {
      let updatedQuestion = { ...prev };
      if (name === 'description') {
        updatedQuestion = { ...updatedQuestion, [name]: value };
      } else if (name in prev.fileTypesAllowed) {
        updatedQuestion.fileTypesAllowed = {
          ...prev.fileTypesAllowed,
          [name]: checked,
        };
      } else if (name.startsWith('option-')) {
        const optionIndex = parseInt(name.split('-')[1]);
        const newOptions = [...prev.options];
        newOptions[optionIndex] = value;
        updatedQuestion.options = newOptions;
      }
      return updatedQuestion;
    });
  };

  const addOption = () => {
    if (isViewMode) return;
    setCurrentQuestion((prev) => ({
      ...prev,
      options: [...prev.options, ''],
    }));
    setErrors((prev) => ({ ...prev, question: '' }));
  };

  const removeOption = (index) => {
    if (isViewMode) return;
    setCurrentQuestion((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index),
    }));
    setErrors((prev) => ({ ...prev, question: '' }));
  };

  const handleFileUpload = (e) => {
    if (isViewMode) return;
    const file = e.target.files[0];
    if (file) {
      const fileType = file.type;
      const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
      if (!validTypes.includes(fileType)) {
        setErrors((prev) => ({ ...prev, question: 'Invalid file type. Allowed: PDF, JPG, PNG, DOC, DOCX' }));
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setCurrentQuestion((prev) => ({
          ...prev,
          file: file,
          filePreview: reader.result,
          fileUrl: '',
          fileType: file.type,
        }));
        setErrors((prev) => ({ ...prev, question: '' }));
      };
      reader.readAsDataURL(file);
    }
  };

  const removeFile = () => {
    if (isViewMode) return;
    setCurrentQuestion((prev) => ({
      ...prev,
      file: null,
      filePreview: null,
      fileUrl: '',
      fileType: '',
    }));
    setErrors((prev) => ({ ...prev, question: '' }));
  };

  const editQuestion = (question) => {
    if (isViewMode) return;
    setCurrentQuestion({
      type: question.type || 'mcq',
      description: question.description || question.text || '',
      options: question.options || [],
      file: null,
      filePreview: question.fileUrl || null,
      fileUrl: question.fileUrl || '',
      fileType: question.fileType || '',
      fileTypesAllowed: question.fileTypesAllowed || {
        pdf: true,
        doc: false,
        docx: false,
        jpg: true,
        png: true,
      },
    });
    setEditingQuestionId(question.id);
    setErrors((prev) => ({ ...prev, question: '' }));
    window.scrollTo({ top: document.querySelector('.question-builder-panel')?.offsetTop || 0, behavior: 'smooth' });
  };

  const addQuestionToExam = () => {
    if (isViewMode) return;
    if (!currentQuestion.description.trim()) {
      setErrors((prev) => ({ ...prev, question: 'Question description is required!' }));
      return;
    }
    if (currentQuestion.type === 'file' && !currentQuestion.file && !currentQuestion.fileUrl) {
      setErrors((prev) => ({ ...prev, question: 'A file is required for file-type questions!' }));
      return;
    }
    if (currentQuestion.type === 'mcq' && currentQuestion.options.filter((opt) => opt.trim()).length < 2) {
      setErrors((prev) => ({ ...prev, question: 'MCQ questions must have at least 2 options!' }));
      return;
    }
    const questionToAdd = {
      ...currentQuestion,
      options: currentQuestion.type === 'mcq' ? currentQuestion.options.filter((opt) => opt.trim()) : undefined,
    };
    setExam((prev) => {
      if (editingQuestionId !== null) {
        return {
          ...prev,
          questions: prev.questions.map((q) =>
            q.id === editingQuestionId ? { ...questionToAdd, id: editingQuestionId, _id: q._id } : q
          ),
        };
      } else {
        const newQuestion = { ...questionToAdd, id: Date.now() };
        return {
          ...prev,
          questions: [...prev.questions, newQuestion],
        };
      }
    });
    setSuccess(editingQuestionId !== null ? 'Question updated successfully!' : 'Question added successfully!');
    setTimeout(() => setSuccess(''), 3000);
    resetCurrentQuestion();
    setEditingQuestionId(null);
  };

  const resetCurrentQuestion = () => {
    if (isViewMode) return;
    setCurrentQuestion({
      type: 'mcq',
      description: '',
      options: [],
      file: null,
      filePreview: null,
      fileUrl: '',
      fileType: '',
      fileTypesAllowed: {
        pdf: true,
        doc: false,
        docx: false,
        jpg: true,
        png: true,
      },
    });
    setErrors((prev) => ({ ...prev, question: '' }));
    setEditingQuestionId(null);
  };

  const handleBackToList = () => {
    navigate('/admin/exams');
  };

  const removeQuestion = (id) => {
    if (isViewMode) return;
    setExam((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== id),
    }));
    setSuccess('Question removed successfully!');
    setTimeout(() => setSuccess(''), 3000);
  };

  // Create New Exam: Save current exam and reset form
  const createNewExam = () => {
    if (isViewMode) return;
    setPreviousExam({ ...exam, selectedSchool, selectedProgram, selectedBatch });
    setExam(initialExamState);
    setSelectedSchool('');
    setSelectedProgram('');
    setSelectedBatch('');
    setErrors({});
    setTimeError('');
    setSuccess('Form reset to create a new exam!');
    setTimeout(() => setSuccess(''), 3000);
  };

  const submitExam = async (isUpdate = false) => {
    if (isViewMode) return;
    const newErrors = {};
    if (!exam.title.trim()) {
      newErrors.title = 'Exam title is required!';
    }
    if (!selectedSchool) {
      newErrors.school = 'School selection is required!';
    }
    if (!selectedProgram) {
      newErrors.program = 'Program selection is required!';
    }
    if (!selectedBatch) {
      newErrors.batch = 'Batch selection is required!';
    }
    if (!exam.class) {
      newErrors.class = 'Batch selection is required!';
    }
    if (!exam.startDate) {
      newErrors.startDate = 'Start date is required!';
    }
    if (!exam.startTimeHours || !exam.startTimeMinutes) {
      newErrors.startTime = 'Start time is required!';
    }
    if (!exam.endTimeHours || !exam.endTimeMinutes) {
      newErrors.endTime = 'End time is required!';
    }
    if (timeError) {
      newErrors.endTime = timeError;
    }
    if (!exam.duration || parseInt(exam.duration) <= 0) {
      newErrors.duration = 'Total exam duration must be a positive number!';
    }
    if (!exam.uploadDuration || parseInt(exam.uploadDuration) <= 0) {
      newErrors.uploadDuration = 'Upload duration must be a positive number!';
    }
    if (exam.questions.length === 0) {
      newErrors.questions = 'At least one question is required!';
    }

    const startHours = parseInt(exam.startTimeHours);
    const startMinutes = parseInt(exam.startTimeMinutes);
    const endHours = parseInt(exam.endTimeHours);
    const endMinutes = parseInt(exam.endTimeMinutes);

    if (isNaN(startHours) || isNaN(startMinutes) || isNaN(endHours) || isNaN(endMinutes)) {
      newErrors.timeFormat = 'Invalid time format!';
    }

    if (startHours > 23 || startMinutes > 59 || endHours > 23 || endMinutes > 59) {
      newErrors.timeFormat = 'Invalid time values! Hours: 0-23, Minutes: 0-59';
    }

    for (const q of exam.questions) {
      if (q.type === 'file' && !q.file && !q.fileUrl) {
        newErrors.questions = 'All file questions must have a file!';
        break;
      }
      if (q.type === 'mcq' && (!q.options || q.options.length < 2)) {
        newErrors.questions = 'All MCQ questions must have at least 2 options!';
        break;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const errorKeys = Object.keys(newErrors);
      if (errorKeys.length > 0) {
        const firstErrorKey = errorKeys[0];
        let elementToScrollTo = null;
        switch (firstErrorKey) {
          case 'title':
            elementToScrollTo = titleRef.current;
            break;
          case 'school':
            elementToScrollTo = schoolRef.current;
            break;
          case 'program':
            elementToScrollTo = programRef.current;
            break;
          case 'batch':
            elementToScrollTo = batchRef.current;
            break;
          case 'class':
            elementToScrollTo = batchRef.current;
            break;
          case 'startDate':
            elementToScrollTo = startDateRef.current;
            break;
          case 'startTime':
            elementToScrollTo = startTimeHoursRef.current;
            break;
          case 'endTime':
            elementToScrollTo = endTimeHoursRef.current;
            break;
          case 'timeFormat':
            elementToScrollTo = startTimeHoursRef.current;
            break;
          case 'duration':
            elementToScrollTo = document.querySelector('.duration-grid .input-group:first-child');
            break;
          case 'uploadDuration':
            elementToScrollTo = uploadDurationRef.current;
            break;
          case 'questions':
            elementToScrollTo = questionListPanelRef.current;
            break;
          default:
            break;
        }
        if (elementToScrollTo) {
          elementToScrollTo.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      return;
    }

    setIsLoading(true);

    const startDateTime = new Date(`${exam.startDate}T${exam.startTimeHours.padStart(2, '0')}:${exam.startTimeMinutes.padStart(2, '0')}:00`).toISOString();
    const endDateTime = new Date(`${exam.startDate}T${exam.endTimeHours.padStart(2, '0')}:${exam.endTimeMinutes.padStart(2, '0')}:00`).toISOString();

    const processedQuestions = exam.questions.map((q) => ({
      description: q.description,
      type: q.type || 'mcq',
      options: q.options,
      fileUrl: q.fileUrl || undefined,
      fileType: q.fileType || undefined,
      fileTypesAllowed: q.type === 'file' ? (q.fileTypesAllowed || {
        pdf: true,
        doc: false,
        docx: false,
        jpg: true,
        png: true,
      }) : undefined,
    }));

    const formData = new FormData();
    formData.append('title', exam.title);
    formData.append('class', exam.class);
    formData.append('startDate', startDateTime);
    formData.append('endDate', endDateTime);
    formData.append('duration', parseInt(exam.duration));
    formData.append('uploadDuration', parseInt(exam.uploadDuration));

    try {
      const questionsJson = JSON.stringify(processedQuestions);
      formData.append('questions', questionsJson);
      console.log('FormData questions:', questionsJson);
    } catch (error) {
      setErrors({ general: 'Failed to serialize questions: Invalid JSON format' });
      console.error('Error serializing questions:', error);
      setIsLoading(false);
      return;
    }

    exam.questions.forEach((q, index) => {
      if (q.type === 'file' && q.file && !q.fileUrl) {
        console.log(`Appending file for question ${index}:`, q.file.name);
        formData.append(`questionFiles[${index}]`, q.file);
      }
    });

    for (let [key, value] of formData.entries()) {
      console.log(`FormData entry: ${key}=${value instanceof File ? `${value.name} (${value.size} bytes)` : value}`);
    }

    try {
      const config = {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000,
      };
      if (isUpdate && isEditMode) {
        // Update existing exam
        await axios.put(`${process.env.REACT_APP_API_URL}/api/exams/${location.state.exam._id}`, formData, config);
        setSuccess('Exam updated successfully!');
      } else {
        // Create new exam
        await axios.post(`${process.env.REACT_APP_API_URL}/api/exams`, formData, config);
        setSuccess('Exam posted successfully!');
      }
      setIsLoading(false);
      setTimeout(() => {
        navigate('/admin/exams');
      }, 2000);
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message;
      setErrors({ general: `Failed to ${isUpdate && isEditMode ? 'update' : 'post'} exam: ${errorMessage}` });
      console.error(`Error ${isUpdate && isEditMode ? 'updating' : 'posting'} exam:`, err);
      setIsLoading(false);
    }
  };

  const formatTimeDisplay = (hours, minutes) => {
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  // Handle Enter key press to move to the next field
  const handleEnterKey = (e, nextRef, index = null) => {
    if (isViewMode) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (nextRef && nextRef.current) {
        nextRef.current.focus();
      } else if (index !== null && optionRefs.current[index + 1]) {
        optionRefs.current[index + 1].focus();
      }
    }
  };

  const getPrograms = () => {
    if (!selectedSchool) return [];
    const school = schools.find((s) => s._id === selectedSchool);
    return school ? school.programs : [];
  };

  const getBatches = () => {
    const programs = getPrograms();
    if (!selectedProgram) return [];
    const program = programs.find((p) => p._id === selectedProgram);
    return program ? program.semesters : [];
  };

  return (
    <div className="exam-creation-wrapper">
      <div className="exam-creation-header">
        <h2>{isViewMode ? 'View Exam' : isEditMode ? 'Edit Exam' : 'Create New Exam'}</h2>
        <div style={{ display: 'flex', gap: 'var(--spacing-md)' }}>
          <button className="back-button" onClick={handleBackToList}>
            <i className="fas fa-arrow-left"></i> Back to Exams
          </button>
          {!isViewMode && (
            <>
              <button
                onClick={() => submitExam(isEditMode)}
                className="submit-exam-action"
                disabled={isLoading}
              >
                {isEditMode ? (
                  <>
                    <i className="fas fa-save"></i> Update Exam
                  </>
                ) : (
                  <>
                    <i className="fas fa-plus-circle"></i> Create New Exam
                  </>
                )}
              </button>
           
            </>
          )}
        </div>
      </div>
      {errors.general && (
        <div className="alert-error">
          <i className="fas fa-exclamation-circle"></i> {errors.general}
        </div>
      )}
      {previousExam && (
        <div className="previous-exam-info">
          <h4>Previous Exam Details (Saved):</h4>
          <p><strong>Title:</strong> {previousExam.title || 'N/A'}</p>
          <p><strong>School:</strong> {schools.find((s) => s._id === previousExam.selectedSchool)?.name || 'N/A'}</p>
          <p><strong>Program:</strong> {schools.find((s) => s._id === previousExam.selectedSchool)?.programs.find((p) => p._id === previousExam.selectedProgram)?.name || 'N/A'}</p>
          <p><strong>Batch:</strong> {schools.find((s) => s._id === previousExam.selectedSchool)?.programs.find((p) => p._id === previousExam.selectedProgram)?.semesters.find((b) => b._id === previousExam.selectedBatch)?.name || 'N/A'}</p>
          <p><strong>Start Date:</strong> {previousExam.startDate || 'N/A'}</p>
          <p><strong>Start Time:</strong> {formatTimeDisplay(previousExam.startTimeHours, previousExam.startTimeMinutes)}</p>
          <p><strong>End Time:</strong> {formatTimeDisplay(previousExam.endTimeHours, previousExam.endTimeMinutes)}</p>
          <p><strong>Duration:</strong> {previousExam.duration || 'N/A'} minutes</p>
          <p><strong>Upload Duration:</strong> {previousExam.uploadDuration || 'N/A'} minutes</p>
          <p><strong>Questions:</strong> {previousExam.questions.length} question(s)</p>
        </div>
      )}
      <div className="exam-details-panel">
        <h3>Exam Information</h3>
        <div className="exam-details-grid">
          <div className="input-group exam-title">
            <label>Exam Title *</label>
            <select
              name="title"
              value={exam.title}
              onChange={handleExamChange}
              ref={titleRef}
              onKeyDown={(e) => handleEnterKey(e, schoolRef)}
              required
              disabled={isViewMode}
            >
              {examTitleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.title && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.title}
              </div>
            )}
          </div>
          <div className="input-group">
            <label>School *</label>
            <select
              name="school"
              value={selectedSchool}
              onChange={handleSchoolChange}
              ref={schoolRef}
              onKeyDown={(e) => handleEnterKey(e, programRef)}
              required
              disabled={isViewMode}
            >
              <option value="">Select School</option>
              {schools.map((school) => (
                <option key={school._id} value={school._id}>
                  {school.name}
                </option>
              ))}
            </select>
            {errors.school && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.school}
              </div>
            )}
          </div>
          <div className="input-group">
            <label>Program *</label>
            <select
              name="program"
              value={selectedProgram}
              onChange={handleProgramChange}
              ref={programRef}
              onKeyDown={(e) => handleEnterKey(e, batchRef)}
              disabled={!selectedSchool || isViewMode}
              required
            >
              <option value="">Select Program</option>
              {getPrograms().map((program) => (
                <option key={program._id} value={program._id}>
                  {program.name}
                </option>
              ))}
            </select>
            {errors.program && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.program}
              </div>
            )}
          </div>
          <div className="input-group">
            <label>Batch *</label>
            <select
              name="batch"
              value={selectedBatch}
              onChange={handleBatchChange}
              ref={batchRef}
              onKeyDown={(e) => handleEnterKey(e, startDateRef)}
              disabled={!selectedProgram || isViewMode}
              required
            >
              <option value="">Select Batch</option>
              {getBatches().map((batch) => (
                <option key={batch._id} value={batch._id}>
                  {batch.name} ({batch.students ? batch.students.length : 0} students)
                </option>
              ))}
            </select>
            {errors.batch && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.batch}
              </div>
            )}
          </div>
        </div>
        <div className="exam-timing-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--spacing-md)' }}>
          <div className="input-group">
            <label>Date *</label>
            <input
              type="date"
              name="startDate"
              value={exam.startDate}
              onChange={handleExamChange}
              min={today}
              ref={startDateRef}
              onKeyDown={(e) => handleEnterKey(e, startTimeHoursRef)}
              required
              disabled={isViewMode}
            />
            {errors.startDate && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.startDate}
              </div>
            )}
          </div>
          <div className="input-group">
            <label>Start Time (24hr) *</label>
            <div className="time-input-group">
              <input
                type="number"
                name="startTimeHours"
                value={exam.startTimeHours}
                onChange={handleExamChange}
                min="0"
                max="23"
                placeholder="HH"
                maxLength="2"
                ref={startTimeHoursRef}
                onKeyDown={(e) => handleEnterKey(e, startTimeMinutesRef)}
                required
                disabled={isViewMode}
              />
              <span style={{ margin: '0 5px', alignSelf: 'center' }}>:</span>
              <input
                type="number"
                name="startTimeMinutes"
                value={exam.startTimeMinutes}
                onChange={handleExamChange}
                min="0"
                max="59"
                placeholder="MM"
                maxLength="2"
                ref={startTimeMinutesRef}
                onKeyDown={(e) => handleEnterKey(e, endTimeHoursRef)}
                required
                disabled={isViewMode}
              />
              <small style={{ display: 'block', fontSize: '0.75rem', color: '#666' }}>
                {formatTimeDisplay(exam.startTimeHours, exam.startTimeMinutes)}
              </small>
            </div>
            {errors.startTime && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.startTime}
              </div>
            )}
          </div>
          <div className="input-group">
            <label>End Time (24hr) *</label>
            <div className="time-input-group">
              <input
                type="number"
                name="endTimeHours"
                value={exam.endTimeHours}
                onChange={handleExamChange}
                min="0"
                max="23"
                placeholder="HH"
                maxLength="2"
                ref={endTimeHoursRef}
                onKeyDown={(e) => handleEnterKey(e, endTimeMinutesRef)}
                required
                disabled={isViewMode}
              />
              <span style={{ margin: '0 5px', alignSelf: 'center' }}>:</span>
              <input
                type="number"
                name="endTimeMinutes"
                value={exam.endTimeMinutes}
                onChange={handleExamChange}
                min="0"
                max="59"
                placeholder="MM"
                maxLength="2"
                ref={endTimeMinutesRef}
                onKeyDown={(e) => handleEnterKey(e, uploadDurationRef)}
                required
                disabled={isViewMode}
              />
              <small style={{ display: 'block', fontSize: '0.75rem', color: '#666' }}>
                {formatTimeDisplay(exam.endTimeHours, exam.endTimeMinutes)}
              </small>
            </div>
            {(errors.endTime || timeError) && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.endTime || timeError}
              </div>
            )}
          </div>
        </div>
        <div className="duration-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--spacing-xl)', marginBottom: 'var(--spacing-xl)' }}>
          <div className="input-group">
            <label>Calculated Total Exam Duration (minutes) *</label>
            <input
              type="number"
              name="duration"
              value={exam.duration}
              readOnly
              placeholder="Calculated from times"
              required
              disabled={isViewMode}
            />
            {errors.duration && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.duration}
              </div>
            )}
          </div>
          <div className="input-group">
            <label>Upload Duration (minutes) *</label>
            <input
              type="number"
              name="uploadDuration"
              value={exam.uploadDuration}
              onChange={handleExamChange}
              min="1"
              placeholder="Enter upload duration in minutes"
              ref={uploadDurationRef}
              onKeyDown={(e) => handleEnterKey(e, questionDescriptionRef)}
              required
              disabled={isViewMode}
            />
            {errors.uploadDuration && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.uploadDuration}
              </div>
            )}
          </div>
        </div>
      </div>
      {!isViewMode && (
        <div className="question-builder-panel">
          <h3>{editingQuestionId !== null ? 'Edit Question' : 'Add Question'}</h3>
          <div className="question-type-selector">
            {[
              { value: 'mcq', label: 'MCQ', icon: 'fas fa-list-alt' },
              { value: 'descriptive', label: 'Descriptive', icon: 'fas fa-edit' },
              { value: 'file', label: 'Question Upload', icon: 'fas fa-cloud-upload-alt' },
            ].map((type) => (
              <label key={type.value} className="type-choice">
                <input
                  type="radio"
                  name="questionType"
                  value={type.value}
                  checked={currentQuestion.type === type.value}
                  onChange={(e) => handleQuestionTypeChange(e.target.value)}
                />
                <div className="choice-content">
                  <i className={type.icon}></i>
                  <span>{type.label}</span>
                </div>
              </label>
            ))}
          </div>
          <div className="input-group">
            <label>Question Description *</label>
            <input
              type="text"
              name="description"
              value={currentQuestion.description}
              onChange={handleQuestionChange}
              required
              placeholder="Enter question description"
              ref={questionDescriptionRef}
              onKeyDown={(e) => {
                if (currentQuestion.type === 'mcq' && optionRefs.current[0]) {
                  handleEnterKey(e, optionRefs.current[0]);
                }
              }}
            />
            {errors.question && (
              <div className="field-error">
                <i className="fas fa-exclamation-circle"></i> {errors.question}
              </div>
            )}
          </div>
          {currentQuestion.type === 'mcq' && (
            <div className="options-panel">
              <label>Options</label>
              <div className="options-list">
                {currentQuestion.options.map((option, index) => (
                  <div key={index} className="option-row">
                    <div className="option-input-wrapper">
                      <span className="option-label">{String.fromCharCode(65 + index)}.</span>
                      <input
                        type="text"
                        name={`option-${index}`}
                        value={option}
                        onChange={handleQuestionChange}
                        placeholder={`Enter option ${String.fromCharCode(65 + index)}`}
                        className="option-input"
                        ref={(el) => (optionRefs.current[index] = el)}
                        onKeyDown={(e) => handleEnterKey(e, optionRefs.current[index + 1], index)}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeOption(index)}
                      className="option-remove-btn"
                    >
                      <i className="fas fa-trash"></i>
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addOption}
                className="add-option-action"
              >
                <i className="fas fa-plus"></i> Add Option
              </button>
              {errors.question && (
                <div className="field-error">
                  <i className="fas fa-exclamation-circle"></i> {errors.question}
              </div>
              )}
            </div>
          )}
          {currentQuestion.type === 'file' && (
            <>
              <div className="input-group">
                <label>Upload Question File *</label>
                <div className="file-upload-zone">
                  <label className="file-upload-control">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                      onChange={handleFileUpload}
                      required={!currentQuestion.fileUrl}
                    />
                    <div className="upload-content">
                      <i className="fas fa-cloud-upload-alt"></i>
                      <p>Click or drag to upload</p>
                      <small>Allowed types: PDF, JPG, PNG, DOC, DOCX</small>
                    </div>
                  </label>
                </div>
                {errors.question && (
                  <div className="field-error">
                    <i className="fas fa-exclamation-circle"></i> {errors.question}
                  </div>
                )}
              </div>
              {(currentQuestion.filePreview || currentQuestion.fileUrl) && (
                <div className="file-preview-area">
                  {currentQuestion.fileType?.startsWith('image/') || currentQuestion.fileUrl?.match(/\.(jpg|jpeg|png)$/i) ? (
                    <img
                      src={currentQuestion.filePreview || currentQuestion.fileUrl}
                      alt="Question preview"
                      className="file-preview-img"
                    />
                  ) : (currentQuestion.fileType?.startsWith('application/pdf') || currentQuestion.fileUrl?.match(/\.pdf$/i)) ? (
                    <div className="pdf-preview-display">
                      <iframe
                        src={currentQuestion.filePreview || currentQuestion.fileUrl}
                        title="PDF Preview"
                        style={{ width: '100%', height: '400px', border: '1px solid #ccc' }}
                      />
                    </div>
                  ) : (
                    <div className="file-preview-display">
                      <i className="fas fa-file"></i>
                      <a href={currentQuestion.fileUrl} target="_blank" rel="noopener noreferrer">
                        View File
                      </a>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={removeFile}
                    className="file-remove-btn"
                  >
                    <i className="fas fa-trash"></i> Remove File
                  </button>
                </div>
              )}
              <div className="input-group">
                <label>Allowed File Types (for student answers)</label>
                <div className="file-type-choices">
                  {Object.entries(currentQuestion.fileTypesAllowed).map(([type, allowed]) => (
                    <label key={type} className={`file-type-choice ${allowed ? 'active' : ''}`}>
                      <input
                        type="checkbox"
                        name={type}
                        checked={allowed}
                        onChange={handleQuestionChange}
                      />
                      <span>{type.toUpperCase()}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}
          <div className="question-controls">
            <button
              type="button"
              onClick={addQuestionToExam}
              className="add-question-action"
            >
              <i className="fas fa-plus-circle"></i> {editingQuestionId !== null ? 'Update Question' : 'Add Question'}
            </button>
            <button
              type="button"
              onClick={resetCurrentQuestion}
              className="reset-question-action"
            >
              <i className="fas fa-undo"></i> {editingQuestionId !== null ? 'Cancel Edit' : 'Reset Question'}
            </button>
          </div>
        </div>
      )}
      <div className="question-list-panel" ref={questionListPanelRef}>
        <h3>Added Questions</h3>
        {errors.questions && (
          <div className="field-error">
            <i className="fas fa-exclamation-circle"></i> {errors.questions}
          </div>
        )}
        {exam.questions.length === 0 ? (
          <p className="no-questions">No questions added yet.</p>
        ) : (
          <div className="question-list">
            {exam.questions.map((question, index) => (
              <div
                key={question.id}
                className="question-card"
              >
                <div className="question-card-header">
                  <span className="question-number">Question {index + 1}</span>
                  <div className="question-card-actions">
                    {!isViewMode && (
                      <>
                        <button
                          className="question-edit-btn"
                          onClick={() => editQuestion(question)}
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          className="question-remove-btn"
                          onClick={() => removeQuestion(question.id)}
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="question-card-body">
                  <p className="question-text">{question.description}</p>
                  <div className="question-info">
                    <span>{question.type === 'mcq' ? 'MCQ' : question.type === 'descriptive' ? 'Descriptive' : 'File Upload'}</span>
                    {question.type === 'mcq' && question.options && (
                      <div className="question-options">
                        <span>Options: {question.options.map((opt) => opt.substring(0, 20) + '...').join(', ')}</span>
                      </div>
                    )}
                    {question.type === 'file' && (
                      <div className="question-file-info">
                        <span>Allowed Types: {Object.entries(question.fileTypesAllowed || {})
                          .filter(([_, allowed]) => allowed)
                          .map(([type]) => type.toUpperCase())
                          .join(', ')}</span>
                        {question.fileUrl && (
                          question.fileUrl.match(/\.pdf$/i) ? (
                            <div className="pdf-preview-display">
                              <iframe
                                src={question.fileUrl}
                                title="Question File Preview"
                                style={{ width: '100%', height: '200px', border: '1px solid #ccc' }}
                              />
                            </div>
                          ) : question.fileUrl.match(/\.(jpg|jpeg|png)$/i) ? (
                            <img
                              src={question.fileUrl}
                              alt="Question preview"
                              style={{ maxWidth: '200px', maxHeight: '200px' }}
                            />
                          ) : (
                            <a href={question.fileUrl} target="_blank" rel="noopener noreferrer">
                              View File
                            </a>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="exam-submission-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', flexWrap: 'wrap', justifyContent: 'center' }}>
          {!isViewMode && (
            <button
              onClick={() => submitExam(false)}
              className="submit-exam-action"
              disabled={exam.questions.length === 0 || isLoading}
            >
              {isLoading ? (
                <>
                  <div className="button-spinner"></div>
                  Posting...
                </>
              ) : (
                <>
                  <i className="fas fa-save"></i> Post Exam
                </>
              )}
            </button>
          )}
          {success && (
            <div className="alert-success" style={{ display: 'inline-flex', padding: 'var(--spacing-sm)', fontSize: '0.875rem' }}>
              <i className="fas fa-check-circle"></i>
              {success}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExamCreation;