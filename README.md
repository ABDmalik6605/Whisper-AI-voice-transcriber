# Whisper AI - Audio Transcription Web Application

A modern web application for audio transcription using OpenAI's Whisper model with automatic language detection.

## 🚀 Features

- **Multi-language Support**: Transcribe audio in 99+ languages
- **Auto-detection**: Automatically detect the language of your audio
- **Real-time Transcription**: Live voice-to-text conversion
- **File Upload**: Support for multiple audio formats (WAV, MP3, M4A, FLAC, OGG, AAC, WMA, WEBM, MP4)
- **Modern UI**: Beautiful, responsive interface with gradient design
- **Download & Copy**: Export transcriptions as text files

## 📁 Project Structure

```
whisper-small/
├── backend/           # Flask API server
│   ├── app.py        # Main Flask application
│   ├── requirements.txt
│   └── uploads/      # Temporary file storage
├── frontend/          # Next.js React application
│   ├── app/          # Next.js app directory
│   ├── package.json
│   ├── next.config.js
│   └── ...           # Other Next.js config files
├── models/            # Whisper model files
│   ├── config.json
│   ├── tokenizer.json
│   └── ...           # Model weights and configs
└── README.md         # This file
```

## 🛠️ Installation

### Prerequisites

- Python 3.8+
- Node.js 16+
- FFmpeg (for audio processing)

### Model Files

The Whisper model files (~3GB) are excluded from git to keep the repository size manageable. You have two options:

1. **Download automatically** (recommended):
   ```bash
   download-models.bat
   ```

2. **Download manually**:
   - Create a `models/` directory
   - Download the Whisper small model from Hugging Face
   - Place all model files in the `models/` directory

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Start the Flask server:
   ```bash
   python app.py
   ```

The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install Node.js dependencies:
   ```bash
   npm install
   ```

3. Start the Next.js development server:
   ```bash
   npm run dev
   ```

The frontend will run on `http://localhost:3000`

## 🎯 Usage

1. **Open the Application**: Navigate to `http://localhost:3000`
2. **Upload Audio**: Drag and drop or click to upload an audio file
3. **Select Language**: Choose "Auto-detect" for automatic language detection or select a specific language
4. **Transcribe**: Click "Transcribe Audio" to start the process
5. **View Results**: See the transcription in the results panel
6. **Export**: Download or copy the transcription text

## 🌍 Supported Languages

- **Auto-detect**: Automatically detects the language
- **English** 🇺🇸
- **Hindi** 🇮🇳
- **Urdu** 🇵🇰
- **French** 🇫🇷
- **Spanish** 🇪🇸
- **German** 🇩🇪
- **Italian** 🇮🇹
- **Portuguese** 🇵🇹
- **Russian** 🇷🇺
- **Japanese** 🇯🇵
- **Chinese** 🇨🇳
- **Korean** 🇰🇷
- **Arabic** 🇸🇦
- And 85+ more languages!

## 🔧 Configuration

### Backend Configuration

The backend uses the Whisper small model for optimal performance. Key settings in `backend/app.py`:

- **Max file size**: 50MB
- **Supported formats**: WAV, MP3, M4A, FLAC, OGG, AAC, WMA, WEBM, MP4
- **CORS**: Configured for `http://localhost:3000`

### Frontend Configuration

The frontend is built with Next.js 13+ and uses:

- **Tailwind CSS**: For styling
- **Axios**: For API communication
- **Lucide React**: For icons

## 🚀 Deployment

### Backend Deployment

1. Set up a Python environment on your server
2. Install dependencies: `pip install -r requirements.txt`
3. Run with a production WSGI server like Gunicorn:
   ```bash
   gunicorn -w 4 -b 0.0.0.0:5000 app:app
   ```

### Frontend Deployment

1. Build the application:
   ```bash
   npm run build
   ```
2. Deploy to Vercel, Netlify, or any static hosting service

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- [OpenAI Whisper](https://github.com/openai/whisper) - The transcription model
- [Next.js](https://nextjs.org/) - React framework
- [Tailwind CSS](https://tailwindcss.com/) - CSS framework
- [Flask](https://flask.palletsprojects.com/) - Python web framework

## 🐛 Troubleshooting

### Common Issues

1. **Model not loading**: Ensure all model files are in the `models/` directory
2. **CORS errors**: Check that the backend is running on port 5000
3. **Audio format issues**: Install FFmpeg for better format support
4. **Memory issues**: The Whisper model requires ~1GB RAM

### Getting Help

If you encounter issues:
1. Check the browser console for frontend errors
2. Check the terminal for backend errors
3. Ensure all dependencies are installed
4. Verify that both servers are running

---

**Made with ❤️ using OpenAI's Whisper technology**

