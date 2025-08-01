#!/usr/bin/env python3
"""
Whisper Web Application

A Flask web app that provides a frontend for the Whisper small model.
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import uuid
import librosa
import torch
from transformers import WhisperProcessor, WhisperForConditionalGeneration
from werkzeug.utils import secure_filename

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50MB max file size
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['SECRET_KEY'] = 'whisper-secret-key-2024'

# Enable CORS for Next.js frontend
CORS(app, origins=["http://localhost:3000"], supports_credentials=True)

# Ensure upload directory exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Global variables for model and processor
model = None
processor = None

def load_model():
    """Load the Whisper model and processor."""
    global model, processor
    if model is None or processor is None:
        print("Loading Whisper model...")
        processor = WhisperProcessor.from_pretrained("../models")
        model = WhisperForConditionalGeneration.from_pretrained("../models")
        
        # Move to device
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model = model.to(device)
        print(f"Model loaded on {device}")
    
    return processor, model

def allowed_file(filename):
    """Check if file extension is allowed."""
    allowed_extensions = {'wav', 'mp3', 'm4a', 'flac', 'ogg', 'aac', 'wma', 'webm', 'mp4'}
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions

def transcribe_audio_file(audio_path, language=None, task="transcribe"):
    """Transcribe audio file using Whisper model."""
    detected_language = None
    try:
        # Load model
        processor, model = load_model()
        
        # Try different audio loading approaches for webm files
        try:
            # First try with librosa
            audio_array, sampling_rate = librosa.load(audio_path, sr=16000)
        except Exception as librosa_error:
            # For webm files, try using ffmpeg-python if available
            try:
                import subprocess
                import tempfile
                import numpy as np
                
                # Convert webm to wav using ffmpeg
                temp_wav = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
                temp_wav.close()
                
                # Use ffmpeg to convert webm to wav
                cmd = [
                    'ffmpeg', '-i', audio_path, 
                    '-acodec', 'pcm_s16le', 
                    '-ar', '16000', 
                    '-ac', '1', 
                    temp_wav.name, '-y'
                ]
                
                result = subprocess.run(cmd, capture_output=True, text=True)
                
                if result.returncode != 0:
                    raise Exception(f"FFmpeg conversion failed: {result.stderr}")
                
                # Load the converted wav file
                audio_array, sampling_rate = librosa.load(temp_wav.name, sr=16000)
                
                # Clean up temp file
                os.unlink(temp_wav.name)
                
            except Exception as ffmpeg_error:
                # Final fallback: try to use pydub for webm conversion
                try:
                    from pydub import AudioSegment
                    from pydub.utils import which
                    
                    if which("ffmpeg") is not None:
                        # Use pydub to convert webm to wav
                        audio = AudioSegment.from_file(audio_path, format="webm")
                        temp_wav = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
                        temp_wav.close()
                        
                        # Export as wav
                        audio.export(temp_wav.name, format="wav")
                        
                        # Load with librosa
                        audio_array, sampling_rate = librosa.load(temp_wav.name, sr=16000)
                        
                        # Clean up
                        os.unlink(temp_wav.name)
                    else:
                        raise Exception("FFmpeg not found")
                        
                except Exception as pydub_error:
                    raise Exception(f"Unable to process webm audio file. Please install FFmpeg or use a different audio format. Error: {librosa_error}")
        
        # Check if audio is too short
        if len(audio_array) < 1600:  # Less than 0.1 seconds
            raise Exception("Audio file is too short or silent")
        
        # Process audio input
        input_features = processor(
            audio_array, 
            sampling_rate=sampling_rate, 
            return_tensors="pt"
        ).input_features
        
        # Move to same device as model
        device = next(model.parameters()).device
        input_features = input_features.to(device)
        
        # Set forced decoder ids for specific language and task
        forced_decoder_ids = None
        if language and language.strip():
            try:
                forced_decoder_ids = processor.get_decoder_prompt_ids(
                    language=language, 
                    task=task
                )
            except Exception as lang_error:
                # Continue without forced decoder ids
                pass
        else:
            # For auto-detection, we need to use the model's default forced_decoder_ids
            # which includes null for language detection (position 1)
            try:
                # Get the default forced_decoder_ids from the model's generation config
                # This should include the auto-detection setting
                forced_decoder_ids = model.generation_config.forced_decoder_ids
            except Exception as auto_error:
                # Fallback to None
                forced_decoder_ids = None
        
        # Generate transcription
        with torch.no_grad():
            predicted_ids = model.generate(
                input_features, 
                forced_decoder_ids=forced_decoder_ids
            )
        
        # Decode token ids to text
        transcription = processor.batch_decode(
            predicted_ids, 
            skip_special_tokens=True
        )[0]
        
        result = transcription.strip()
        
        if not result:
            raise Exception("No transcription generated - audio may be silent or unclear")
        
        # For auto-detection, try to get the detected language from the model
        if not language or not language.strip():
            try:
                # Try to extract language information from the model's output
                # This is a heuristic approach since Whisper doesn't always return language info
                if hasattr(model, 'config') and hasattr(model.config, 'forced_decoder_ids'):
                    # Check if we can get language info from the generation
                    pass
                
                # For now, we'll return a generic auto-detected message
                detected_language = "auto-detected"
            except Exception as lang_detect_error:
                detected_language = "auto-detected"
        else:
            detected_language = language
        
        return result, detected_language
        
    except Exception as e:
        raise Exception(f"Transcription error: {str(e)}")

@app.route('/')
def index():
    """Health check endpoint."""
    return jsonify({'status': 'Whisper API is running'})

@app.route('/upload', methods=['POST', 'OPTIONS'])
def upload_file():
    if request.method == 'OPTIONS':
        # Handle preflight request
        response = jsonify({'status': 'ok'})
        response.headers['Access-Control-Allow-Origin'] = 'http://localhost:3000'
        response.headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
        return response
    """Handle file upload and transcription."""
    try:
        # Check if file was uploaded
        if 'audio_file' not in request.files:
            return jsonify({'error': 'No file uploaded'}), 400
        
        file = request.files['audio_file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        # For real-time audio, the filename might be generic, so we'll be more lenient
        filename = file.filename
        is_realtime = filename in ['realtime.wav', 'realtime.webm', 'realtime.mp4'] or 'realtime' in filename
        
        if not is_realtime and not allowed_file(filename):
            return jsonify({'error': 'Invalid file type. Supported: WAV, MP3, M4A, FLAC, OGG, AAC, WMA, WEBM, MP4'}), 400
        
        # Get language from form (task is always 'transcribe' now)
        language = request.form.get('language', '').strip()
        task = 'transcribe'  # Always transcribe, never translate
        

        
        # Create unique filename with proper extension
        if is_realtime:
            # For real-time audio, use a proper extension based on content
            if 'webm' in filename or 'webm' in file.content_type:
                extension = 'webm'
            elif 'mp4' in filename or 'mp4' in file.content_type:
                extension = 'mp4'
            else:
                extension = 'wav'
            unique_filename = f"{uuid.uuid4()}_realtime.{extension}"
        else:
            unique_filename = f"{uuid.uuid4()}_{secure_filename(filename)}"
            
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        
        # Save file
        file.save(filepath)
        
        file_size = os.path.getsize(filepath)
        
        if file_size == 0:
            os.remove(filepath)
            return jsonify({'error': 'Uploaded file is empty'}), 400
        
        # Transcribe
        transcription, detected_language = transcribe_audio_file(
            filepath, 
            language=language if language else None, 
            task=task
        )
        
        # Clean up uploaded file
        os.remove(filepath)
        
        response_data = {
            'success': True,
            'transcription': transcription,
            'language': detected_language,
            'task': task
        }
        
        # Create response with proper headers
        response = jsonify(response_data)
        response.headers['Access-Control-Allow-Origin'] = 'http://localhost:3000'
        response.headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
        return response
        
    except Exception as e:
        # Clean up file if it exists
        if 'filepath' in locals() and os.path.exists(filepath):
            os.remove(filepath)
        return jsonify({'error': str(e)}), 500

@app.route('/health')
def health_check():
    """Health check endpoint."""
    try:
        load_model()
        return jsonify({'status': 'healthy', 'model_loaded': True})
    except Exception as e:
        return jsonify({'status': 'unhealthy', 'error': str(e)}), 500

if __name__ == '__main__':
    # Load model on startup
    load_model()
    print("Starting Whisper Web App...")
    print("Open http://localhost:5000 in your browser")
    app.run(debug=True, host='0.0.0.0', port=5000) 