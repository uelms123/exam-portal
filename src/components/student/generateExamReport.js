import { jsPDF } from 'jspdf';

const VIOLATION_LIMITS = {
  noFaceDetected: 5,
  multipleBodies: 5,
  tabSwitched: 5,
  copyPasteAttempted: 5,
  voiceDetected: Infinity
};

const generateExamReport = (data) => {
  const {
    violations,
    userAnswers,
    uploadedFiles,
    examStartTime,
    examEndTime,
    terminationReason,
    questions,
    wordCounts,
    examTerminated,
    verificationPhoto
  } = data;

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const lineHeight = 7;
  const sectionSpacing = 10;
  let yPos = 20;

  // Add Verification Photo at Top-Right
  if (verificationPhoto) {
    const imgWidth = 30; // Width of the image
    const imgHeight = 40; // Height of the image
    const imgX = pageWidth - imgWidth - 35; // 10mm from right edge
    const imgY = 40; // 10mm from top
    try {
      doc.addImage(verificationPhoto, 'JPEG', imgX, imgY, imgWidth, imgHeight);
    } catch (error) {
      console.error('Error adding verification photo to PDF:', error);
      doc.text('Verification Photo: Not available', 20, yPos);
      yPos += lineHeight;
    }
  }

  // Title
  doc.setFontSize(18);
  doc.setTextColor(40);
  doc.text('Exam Proctoring Report', 105, yPos, { align: 'center' });
  yPos += 20;

  // Exam Information
  doc.setFontSize(12);
  doc.text(`Status: ${examTerminated ? 'Terminated' : 'Completed'}`, 20, yPos);
  yPos += lineHeight;

  if (examTerminated) {
    doc.text(`Termination Reason: ${terminationReason}`, 20, yPos);
    yPos += lineHeight;
  }

  doc.text(`Start Time: ${examStartTime ? new Date(examStartTime).toLocaleString() : 'Not recorded'}`, 20, yPos);
  yPos += lineHeight;
  doc.text(`End Time: ${new Date(examEndTime).toLocaleString()}`, 20, yPos);
  yPos += sectionSpacing * 2;

  // Answers Section
  doc.setFontSize(14);
  doc.text('Student Answers:', 20, yPos);
  yPos += lineHeight + 5;

  doc.setFontSize(12);
  questions.forEach((question, index) => {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.text(`Q${question.originalIndex}: ${question.text}`, 20, yPos);
    yPos += lineHeight;

    const answer = userAnswers[question.id] || 'No answer provided';
    if (question.type === 'mcq') {
      doc.text(`Selected Answer: ${answer}`, 25, yPos);
      yPos += lineHeight;
    } else if (question.type === 'descriptive') {
      const maxLength = 500; // Limit to prevent overflow
      const truncatedAnswer = answer.length > maxLength ? answer.slice(0, maxLength) + '...' : answer;
      const lines = doc.splitTextToSize(`Answer: ${truncatedAnswer}`, 160); // Wrap text to fit page
      doc.text(lines, 25, yPos);
      yPos += lines.length * lineHeight;
      if (wordCounts[question.id]) {
        doc.text(`Word Count: ${wordCounts[question.id]}`, 25, yPos);
        yPos += lineHeight;
      }
    }
    yPos += 5;
  });
  yPos += sectionSpacing;

  // Files Section
  if (!examTerminated || (examStartTime && (new Date(examEndTime) - new Date(examStartTime) > 10000))) {
    doc.setFontSize(14);
    doc.text('Uploaded Files:', 20, yPos);
    yPos += lineHeight + 5;

    doc.setFontSize(12);
    questions.forEach((question, index) => {
      if (yPos > 250) {
        doc.addPage();
        yPos = 20;
      }

      if (question.type === 'file') {
        doc.text(`Q${question.originalIndex}: ${question.text}`, 20, yPos);
        yPos += lineHeight;

        if (uploadedFiles[question.id]) {
          doc.text(`File Uploaded: ${uploadedFiles[question.id].name}`, 25, yPos);
          yPos += lineHeight;
        } else {
          doc.text('No file uploaded', 25, yPos);
          yPos += lineHeight;
        }
        yPos += 5;
      }
    });
    yPos += sectionSpacing;
  }

  // Violations Section
  doc.setFontSize(14);
  doc.text('Proctoring Violations:', 20, yPos);
  yPos += lineHeight + 5;

  doc.setFontSize(12);
  const totalViolations = Object.values(violations).reduce((acc, val) => acc + val, 0);
  const violationsData = [
    { label: 'Total Violations', value: String(totalViolations) },
    { label: 'Face Not Detected', value: `${violations.noFaceDetected}/${VIOLATION_LIMITS.noFaceDetected}` },
    { label: 'Multiple People', value: `${violations.multipleBodies}/${VIOLATION_LIMITS.multipleBodies}` },
    { label: 'Tab Switches', value: `${violations.tabSwitched}/${VIOLATION_LIMITS.tabSwitched}` },
    { label: 'Copy/Paste Attempts', value: `${violations.copyPasteAttempted}/${VIOLATION_LIMITS.copyPasteAttempted}` },
    { label: 'Voice Detected', value: String(violations.voiceDetected) }
  ];

  violationsData.forEach((item) => {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }
    doc.text(`${item.label}: ${item.value}`, 20, yPos);
    yPos += lineHeight;
  });

  return doc;
};

export default generateExamReport;