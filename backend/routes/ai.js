const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authMiddleware } = require('../middleware/auth');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

// POST /analyze-image (Camera Emergency Scanner / Upload Image)
router.post('/analyze-image', authMiddleware, async (req, res) => {
  try {
    const { imageBase64, sampleType } = req.body;
    
    // Default mock detections based on selection
    let detections = [];
    let severity = 3;
    let type = 'Medical Emergency';
    let summary = 'Standard medical check or low severity incident reported.';

    const selectedType = sampleType || 'fire';

    if (selectedType === 'fire') {
      detections = [
        { label: 'Fire', confidence: 0.94, box: { x: 80, y: 120, width: 220, height: 310 } },
        { label: 'Smoke', confidence: 0.88, box: { x: 30, y: 10, width: 400, height: 200 } }
      ];
      severity = 9;
      type = 'Fire Emergency';
      summary = 'WARNING: High intensity fire detected in building structure with dense black smoke. Action required.';
    } else if (selectedType === 'accident') {
      detections = [
        { label: 'Accident', confidence: 0.91, box: { x: 150, y: 180, width: 320, height: 220 } },
        { label: 'Injury', confidence: 0.76, box: { x: 220, y: 200, width: 80, height: 110 } }
      ];
      severity = 8;
      type = 'Road Accident';
      summary = 'CRITICAL: Multiple vehicle collision detected with visible chassis deformation. High likelihood of occupant injuries.';
    } else if (selectedType === 'violence') {
      detections = [
        { label: 'Violence', confidence: 0.85, box: { x: 100, y: 80, width: 250, height: 350 } }
      ];
      severity = 7;
      type = 'Crime Incident';
      summary = 'ALERT: Crowd physical dispute or aggressive violence detected. Immediate law enforcement dispatch recommended.';
    } else if (selectedType === 'medical') {
      detections = [
        { label: 'Injury', confidence: 0.92, box: { x: 100, y: 200, width: 150, height: 150 } }
      ];
      severity = 6;
      type = 'Medical Emergency';
      summary = 'ALERT: Individual collapse or bleeding injury detected. Emergency paramedic response suggested.';
    }

    // Attempt to enrich with Gemini if key is provided and base64 is available
    if (GEMINI_API_KEY && imageBase64) {
      try {
        const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: "Analyze this emergency image. Identify the incident type (Fire, Road Accident, Medical, Crime, Railway, Natural Disaster), severity score (1-10), and write a 2-sentence summary report of the situation."
                    },
                    {
                      inlineData: {
                        mimeType: "image/jpeg",
                        data: cleanBase64
                      }
                    }
                  ]
                }
              ]
            })
          }
        );
        const data = await response.json();
        const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (responseText) {
          summary = responseText;
        }
      } catch (geminiError) {
        console.error('Gemini API call failed, using mock data:', geminiError.message);
      }
    }

    // Save report in ImageReports DB
    const ImageReport = getModel('ImageReport');
    const imageReport = await ImageReport.create({
      reporter: req.user._id,
      imageUrl: imageBase64 ? '(Base64 Image Data)' : `https://images.unsplash.com/photo-emergency-${selectedType}`,
      detections
    });

    res.json({
      reportId: imageReport._id,
      type,
      severity,
      detections,
      aiSummary: summary,
      priority: severity >= 8 ? 'CRITICAL' : 'HIGH'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error analyzing image.' });
  }
});

// POST /analyze-video (Temporal AI Video Analysis)
router.post('/analyze-video', authMiddleware, async (req, res) => {
  try {
    const { videoName, sampleType } = req.body;
    
    let detections = [{ label: 'Smoke', confidence: 0.90 }, { label: 'Fire', confidence: 0.82 }];
    let timeline = [
      { timestamp: '00:02', event: 'Smoke column begins rising from structural core' },
      { timestamp: '00:06', event: 'Visible fire hazard flashes in second floor window' },
      { timestamp: '00:10', event: 'Crowd panic triggers - multiple occupants fleeing' }
    ];
    let type = 'Fire Emergency';
    let severity = 8;
    let summary = 'AI Video analysis detected sudden structural fire outbreak on second story. Extreme crowd evacuation observed. High priority response needed.';

    const selectedType = sampleType || 'fire';

    if (selectedType === 'accident') {
      detections = [{ label: 'Crash', confidence: 0.95 }, { label: 'Car Flame', confidence: 0.65 }];
      timeline = [
        { timestamp: '00:01', event: 'SUV slides across center divider line' },
        { timestamp: '00:03', event: 'Frontal impacts with secondary sedan' },
        { timestamp: '00:08', event: 'Engine compartment ignition with white smoke' },
        { timestamp: '00:12', event: 'Distress call from oncoming traffic witnesses' }
      ];
      type = 'Road Accident';
      severity = 9;
      summary = 'AI Video analysis detected major high-speed multi-car impact. Visual evidence of engine smoking and structural cabin crush. Dispatching medical and highway patrols.';
    } else if (selectedType === 'violence') {
      detections = [{ label: 'Crowd Brawl', confidence: 0.88 }, { label: 'Assault', confidence: 0.82 }];
      timeline = [
        { timestamp: '00:03', event: 'Group size aggregates to 10+ individuals' },
        { timestamp: '00:07', event: 'Physical altercation starts with weapons visible' },
        { timestamp: '00:14', event: 'Rapid dispersal of bystanders' }
      ];
      type = 'Crime Incident';
      severity = 7;
      summary = 'AI Video analysis detected active physical altercation involving multiple assailants. Visual confirmation of hand weapons. Law enforcement dispatch triggered.';
    }

    const VideoReport = getModel('VideoReport');
    const videoReport = await VideoReport.create({
      reporter: req.user._id,
      videoUrl: videoName || 'uploaded_video.mp4',
      detections,
      timeline
    });

    res.json({
      reportId: videoReport._id,
      type,
      severity,
      detections,
      timeline,
      aiSummary: summary,
      priority: severity >= 8 ? 'CRITICAL' : 'HIGH'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error analyzing video file.' });
  }
});

// POST /analyze-audio (Audio acoustic decibel processing)
router.post('/analyze-audio', authMiddleware, async (req, res) => {
  try {
    const { audioBase64, sampleType } = req.body;
    
    let detections = [
      { label: 'Screams', confidence: 0.89 },
      { label: 'Distress Calls', confidence: 0.92 },
      { label: 'Explosion', confidence: 0.05 },
      { label: 'Crash Sound', confidence: 0.12 },
      { label: 'Gunshot-like sounds', confidence: 0.02 }
    ];
    let type = 'Medical Emergency';
    let severity = 6;
    let summary = 'Acoustic AI detected persistent high-pitch human screams and verbal distress alerts (e.g. "help me!"). Recommended paramedics dispatch.';

    const selectedType = sampleType || 'screams';

    if (selectedType === 'explosion' || selectedType === 'gunshot') {
      detections = [
        { label: 'Explosion', confidence: 0.95 },
        { label: 'Gunshot-like sounds', confidence: 0.91 },
        { label: 'Screams', confidence: 0.84 },
        { label: 'Distress Calls', confidence: 0.70 },
        { label: 'Crash Sound', confidence: 0.40 }
      ];
      type = 'Crime Incident';
      severity = 10;
      summary = 'CRITICAL ALERT: Double high-decibel impulse sounds detected resembling industrial explosion or gunshots. Screams detected in vicinity. Tactical dispatch requested.';
    } else if (selectedType === 'crash') {
      detections = [
        { label: 'Crash Sound', confidence: 0.96 },
        { label: 'Distress Calls', confidence: 0.75 },
        { label: 'Screams', confidence: 0.60 },
        { label: 'Explosion', confidence: 0.10 },
        { label: 'Gunshot-like sounds', confidence: 0.05 }
      ];
      type = 'Road Accident';
      severity = 8;
      summary = 'ALERT: Metal impact screech sound matching automobile crash profiles. Distress signals active. Recommended highway patrols.';
    }

    const AudioReport = getModel('AudioReport');
    const audioReport = await AudioReport.create({
      reporter: req.user._id,
      audioUrl: audioBase64 ? '(Recorded Audio Segment)' : 'sound_incident.wav',
      detections
    });

    res.json({
      reportId: audioReport._id,
      type,
      severity,
      detections,
      aiSummary: summary,
      priority: severity >= 8 ? 'CRITICAL' : 'HIGH'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error analyzing audio input.' });
  }
});

module.exports = router;
