@echo off
echo Downloading Whisper Small Model Files...
echo.
echo This will download the Whisper small model files (~3GB total)
echo Make sure you have a stable internet connection.
echo.
pause

echo Creating models directory...
mkdir models 2>nul

echo Downloading model files...
cd models

echo Downloading from Hugging Face...
python -c "from transformers import WhisperProcessor, WhisperForConditionalGeneration; processor = WhisperProcessor.from_pretrained('openai/whisper-small'); model = WhisperForConditionalGeneration.from_pretrained('openai/whisper-small'); processor.save_pretrained('.'); model.save_pretrained('.'); print('Model files downloaded successfully!')"

cd ..

echo.
echo Model files downloaded to models/ directory
echo You can now run setup.bat to install dependencies
echo.
pause 