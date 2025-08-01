'use client'

import { useState, useRef, useEffect } from 'react'
import { Upload, Mic, FileAudio, Copy, Download, Loader2, CheckCircle, AlertCircle, Sparkles, Globe, Zap, MicOff, Square } from 'lucide-react'
import axios from 'axios'

interface TranscriptionResult {
  success: boolean
  transcription: string
  language: string
  task: string
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<TranscriptionResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [language, setLanguage] = useState('')
  const [isDragOver, setIsDragOver] = useState(false)
  const [progress, setProgress] = useState(0)
  const [isRecording, setIsRecording] = useState(false)
  const [isRealTimeMode, setIsRealTimeMode] = useState(false)
  const [realTimeText, setRealTimeText] = useState('')
  const [audioChunks, setAudioChunks] = useState<Blob[]>([])
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const languages = [
    { value: '', label: 'Auto-detect', flag: '🌍' },
    { value: 'en', label: 'English', flag: '🇺🇸' },
    { value: 'hi', label: 'Hindi', flag: '🇮🇳' },
    { value: 'ur', label: 'Urdu', flag: '🇵🇰' },
    { value: 'fr', label: 'French', flag: '🇫🇷' },
    { value: 'es', label: 'Spanish', flag: '🇪🇸' },
    { value: 'de', label: 'German', flag: '🇩🇪' },
    { value: 'it', label: 'Italian', flag: '🇮🇹' },
    { value: 'pt', label: 'Portuguese', flag: '🇵🇹' },
    { value: 'ru', label: 'Russian', flag: '🇷🇺' },
    { value: 'ja', label: 'Japanese', flag: '🇯🇵' },
    { value: 'zh', label: 'Chinese', flag: '🇨🇳' },
    { value: 'ko', label: 'Korean', flag: '🇰🇷' },
    { value: 'ar', label: 'Arabic', flag: '🇸🇦' },
  ]

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      setError(null)
      setResult(null)
      setProgress(0)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile && droppedFile.type.startsWith('audio/')) {
      setFile(droppedFile)
      setError(null)
      setResult(null)
      setProgress(0)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const simulateProgress = () => {
    setProgress(0)
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(interval)
          return 90
        }
        return prev + Math.random() * 15
      })
    }, 200)
    return interval
  }

  const startRealTimeRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        } 
      })
      
      streamRef.current = stream
      
      // Try different MIME types for better compatibility
      let mimeType = 'audio/webm;codecs=opus'
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm'
      }
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/mp4'
      }
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = ''
      }
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: mimeType || undefined
      })
      
      mediaRecorderRef.current = mediaRecorder
      const chunks: Blob[] = []
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data)
          setAudioChunks(prev => [...prev, event.data])
        }
      }
      
      mediaRecorder.onstop = async () => {
        if (chunks.length > 0) {
          const audioBlob = new Blob(chunks, { type: mimeType || 'audio/webm' })
          
          // Convert to a more compatible format if needed
          if (mimeType && mimeType.includes('webm')) {
            // For webm files, we'll let the backend handle conversion
            await transcribeAudioBlob(audioBlob, 'realtime.webm')
          } else {
            await transcribeAudioBlob(audioBlob, 'realtime.wav')
          }
        }
      }
      
      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event)
        setError('Recording error occurred. Please try again.')
        setIsRecording(false)
      }
      
      mediaRecorder.start(5000) // Capture every 5 seconds for better chunks
      setIsRecording(true)
      setRealTimeText('Listening... Speak now!')
      setError(null)
      
    } catch (err) {
      console.error('Error accessing microphone:', err)
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Microphone access denied. Please allow microphone permissions and try again.')
        } else if (err.name === 'NotFoundError') {
          setError('No microphone found. Please connect a microphone and try again.')
        } else {
          setError(`Microphone error: ${err.message}`)
        }
      } else {
        setError('Unable to access microphone. Please check permissions.')
      }
      setIsRecording(false)
    }
  }

  const stopRealTimeRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      try {
        mediaRecorderRef.current.stop()
        streamRef.current?.getTracks().forEach(track => track.stop())
        setIsRecording(false)
        setRealTimeText(prev => prev + ' [Recording stopped]')
      } catch (err) {
        console.error('Error stopping recording:', err)
        setError('Error stopping recording. Please try again.')
      }
    }
  }

  const transcribeAudioBlob = async (audioBlob: Blob, filename: string) => {
    try {
      if (audioBlob.size === 0) {
        throw new Error('Audio blob is empty - no audio captured')
      }
      
      // Try to convert webm to wav in the frontend if needed
      let processedBlob = audioBlob
      let processedFilename = filename
      
      if (filename.includes('webm')) {
        try {
          // Create an audio context to convert webm to wav
          const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
          const arrayBuffer = await audioBlob.arrayBuffer()
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
          
          // Convert to wav format
          const wavBlob = await audioBufferToWav(audioBuffer)
          processedBlob = wavBlob
          processedFilename = 'realtime.wav'
        } catch (conversionError) {
          // Continue with original blob if conversion fails
        }
      }
      
      const formData = new FormData()
      formData.append('audio_file', processedBlob, processedFilename)
      formData.append('language', language)
      formData.append('task', 'transcribe') // Keep task as 'transcribe' for now

      const response = await axios.post('http://localhost:5000/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 30000, // 30 second timeout
      })

      const newText = response.data.transcription
      
      if (newText && newText.trim()) {
        setRealTimeText(prev => {
          const updated = prev.replace('Listening... Speak now!', '').replace('[Recording stopped]', '')
          return updated + ' ' + newText
        })
      } else {
        setRealTimeText(prev => prev + ' [No speech detected]')
      }
      
      // Auto-restart recording for continuous transcription
      if (isRealTimeMode && isRecording) {
        setTimeout(() => {
          if (isRealTimeMode && !isRecording) {
            startRealTimeRecording()
          }
        }, 1000)
      }
      
    } catch (err: any) {
      let errorMsg = 'Transcription failed'
      
      if (err.response?.data?.error) {
        errorMsg = err.response.data.error
      } else if (err.message) {
        errorMsg = err.message
      } else if (err.code === 'ECONNABORTED') {
        errorMsg = 'Request timeout - server may be overloaded'
      } else if (err.code === 'ERR_NETWORK') {
        errorMsg = 'Network error - check if backend is running'
      }
      
      setRealTimeText(prev => prev + ` [Error: ${errorMsg}]`)
      
      // Still try to restart if in real-time mode
      if (isRealTimeMode && isRecording) {
        setTimeout(() => {
          if (isRealTimeMode && !isRecording) {
            startRealTimeRecording()
          }
        }, 2000)
      }
    }
  }

  // Helper function to convert AudioBuffer to WAV blob
  const audioBufferToWav = async (buffer: AudioBuffer): Promise<Blob> => {
    const length = buffer.length
    const numberOfChannels = buffer.numberOfChannels
    const sampleRate = buffer.sampleRate
    const arrayBuffer = new ArrayBuffer(44 + length * numberOfChannels * 2)
    const view = new DataView(arrayBuffer)
    
    // WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i))
      }
    }
    
    writeString(0, 'RIFF')
    view.setUint32(4, 36 + length * numberOfChannels * 2, true)
    writeString(8, 'WAVE')
    writeString(12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, numberOfChannels, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * numberOfChannels * 2, true)
    view.setUint16(32, numberOfChannels * 2, true)
    view.setUint16(34, 16, true)
    writeString(36, 'data')
    view.setUint32(40, length * numberOfChannels * 2, true)
    
    // Convert audio data
    let offset = 44
    for (let i = 0; i < length; i++) {
      for (let channel = 0; channel < numberOfChannels; channel++) {
        const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]))
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true)
        offset += 2
      }
    }
    
    return new Blob([arrayBuffer], { type: 'audio/wav' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return

    setIsLoading(true)
    setError(null)
    setProgress(0)

    // Start progress simulation
    const progressInterval = simulateProgress()

    try {
      const formData = new FormData()
      formData.append('audio_file', file)
      formData.append('language', language)
      formData.append('task', 'transcribe') // Keep task as 'transcribe' for now

      const response = await axios.post('http://localhost:5000/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60000, // 60 second timeout
        withCredentials: false,
      })

      // Validate response structure
      if (!response.data || typeof response.data !== 'object') {
        throw new Error('Invalid response format from server')
      }

      if (!response.data.transcription) {
        throw new Error('No transcription received from server')
      }

      // Complete progress
      clearInterval(progressInterval)
      setProgress(100)
      
      // Small delay to show 100% completion
      setTimeout(() => {
        setResult(response.data)
        setIsLoading(false)
        setProgress(0)
      }, 500)

    } catch (err: any) {
      clearInterval(progressInterval)
      setProgress(0)
      
      let errorMessage = 'An error occurred during transcription'
      
      if (err.response?.data?.error) {
        errorMessage = err.response.data.error
      } else if (err.code === 'ECONNABORTED') {
        errorMessage = 'Request timeout - server may be overloaded'
      } else if (err.code === 'ERR_NETWORK') {
        errorMessage = 'Network error - check if backend is running'
      } else if (err.message) {
        errorMessage = err.message
      }
      
      setError(errorMessage)
      setIsLoading(false)
    }
  }

  const copyToClipboard = async () => {
    const textToCopy = isRealTimeMode ? realTimeText : result?.transcription
    if (textToCopy) {
      try {
        await navigator.clipboard.writeText(textToCopy)
        // You could add a toast notification here
      } catch (err) {
        console.error('Failed to copy text: ', err)
      }
    }
  }

  const downloadTranscription = () => {
    const textToDownload = isRealTimeMode ? realTimeText : result?.transcription
    if (textToDownload) {
      const blob = new Blob([textToDownload], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'transcription.txt'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
  }

  const clearRealTimeText = () => {
    setRealTimeText('')
    setAudioChunks([])
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500/20 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-cyan-500/20 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-40 left-40 w-80 h-80 bg-pink-500/20 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      <div className="relative z-10 container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="text-center mb-12 animate-fade-in-up">
          <div className="flex items-center justify-center mb-6">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-full blur-lg opacity-75 pulse-glow"></div>
              <Mic className="w-16 h-16 text-white relative z-10 mr-4 floating" />
            </div>
            <h1 className="text-5xl font-bold gradient-text">Whisper AI</h1>
          </div>
          <p className="text-xl text-white/90 max-w-3xl mx-auto leading-relaxed">
            Transform your audio into text with cutting-edge AI technology. 
            <span className="font-semibold text-cyan-400"> 99+ languages</span> supported with 
            <span className="font-semibold text-purple-400"> automatic detection</span>.
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="flex justify-center mb-8">
          <div className="bg-white/10 backdrop-blur-md rounded-xl p-1 border border-white/20">
            <button
              onClick={() => setIsRealTimeMode(false)}
              className={`px-6 py-2 rounded-lg transition-all duration-200 ${
                !isRealTimeMode 
                  ? 'bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 text-white' 
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Upload File
            </button>
            <button
              onClick={() => setIsRealTimeMode(true)}
              className={`px-6 py-2 rounded-lg transition-all duration-200 ${
                isRealTimeMode 
                  ? 'bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 text-white' 
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Real-time Voice
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Upload Section */}
          <div className="lg:col-span-2">
            <div className="card animate-fade-in-up">
              {!isRealTimeMode ? (
                <>
                  <div className="flex items-center mb-8">
                    <div className="w-12 h-12 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center mr-4">
                      <Upload className="w-6 h-6 text-white" />
                    </div>
                    <h2 className="text-3xl font-bold text-white">Upload Audio</h2>
                  </div>
                  
                  <form onSubmit={handleSubmit} className="space-y-8">
                    {/* File Upload Area */}
                    <div
                      className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 cursor-pointer ${
                        isDragOver 
                          ? 'border-purple-500 bg-purple-500/10 scale-105' 
                          : file 
                            ? 'border-cyan-500 bg-cyan-500/10' 
                            : 'border-white/30 hover:border-purple-400 hover:bg-purple-500/5'
                      }`}
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="audio/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      
                      {file ? (
                        <div className="space-y-4">
                          <div className="w-20 h-20 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto">
                            <FileAudio className="w-10 h-10 text-white" />
                          </div>
                          <div>
                            <p className="text-xl font-semibold text-white">{file.name}</p>
                            <p className="text-sm text-white/60 mt-1">
                              {(file.size / 1024 / 1024).toFixed(2)} MB
                            </p>
                          </div>
                          <div className="flex items-center justify-center space-x-2 text-sm text-cyan-400">
                            <CheckCircle className="w-4 h-4" />
                            <span>File ready for transcription</span>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-6">
                          <div className="w-24 h-24 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto">
                            <Upload className="w-12 h-12 text-white" />
                          </div>
                          <div>
                            <p className="text-2xl font-semibold text-white mb-2">
                              Drop your audio file here
                            </p>
                            <p className="text-white/60 mb-4">
                              or click to browse files
                            </p>
                            <div className="flex items-center justify-center space-x-4 text-xs text-white/50">
                              <span>WAV</span>
                              <span>•</span>
                              <span>MP3</span>
                              <span>•</span>
                              <span>M4A</span>
                              <span>•</span>
                              <span>FLAC</span>
                              <span>•</span>
                              <span>OGG</span>
                            </div>
                            <p className="text-xs text-white/40 mt-2">Max 50MB</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Settings */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-semibold text-white mb-3 flex items-center">
                          <Globe className="w-4 h-4 mr-2" />
                          Language
                        </label>
                        <select
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="input-field"
                        >
                          {languages.map((lang) => (
                            <option key={lang.value} value={lang.value} className="bg-gray-900 text-white">
                              {lang.flag} {lang.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    {isLoading && (
                      <div className="space-y-3">
                        <div className="flex justify-between text-sm text-white/80">
                          <span>Processing audio...</span>
                          <span>{Math.round(progress)}%</span>
                        </div>
                        <div className="w-full bg-white/10 rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 h-2 rounded-full transition-all duration-300 ease-out"
                            style={{ width: `${progress}%` }}
                          ></div>
                        </div>
                      </div>
                    )}

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={!file || isLoading}
                      className="btn-primary w-full flex items-center justify-center space-x-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-6 h-6 animate-spin" />
                          <span>Processing your audio...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-6 h-6" />
                          <span>Transcribe Audio</span>
                        </>
                      )}
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <div className="flex items-center mb-8">
                    <div className="w-12 h-12 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center mr-4">
                      <Mic className="w-6 h-6 text-white" />
                    </div>
                    <h2 className="text-3xl font-bold text-white">Real-time Voice</h2>
                  </div>
                  
                  <div className="space-y-6">
                    <div className="text-center">
                      <p className="text-white/80 mb-4">Click the button below to start real-time transcription</p>
                      
                      <div className="flex space-x-4 justify-center">
                        {!isRecording ? (
                          <button
                            onClick={startRealTimeRecording}
                            className="btn-primary flex items-center space-x-2"
                          >
                            <Mic className="w-5 h-5" />
                            <span>Start Recording</span>
                          </button>
                        ) : (
                          <button
                            onClick={stopRealTimeRecording}
                            className="bg-red-500 hover:bg-red-600 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-300 transform hover:scale-105 hover:shadow-lg flex items-center space-x-2"
                          >
                            <Square className="w-5 h-5" />
                            <span>Stop Recording</span>
                          </button>
                        )}
                        
                        {realTimeText && (
                          <button
                            onClick={clearRealTimeText}
                            className="btn-secondary flex items-center space-x-2"
                          >
                            <span>Clear</span>
                          </button>
                        )}
                      </div>
                      
                    </div>

                    {/* Settings for Real-time */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-semibold text-white mb-3 flex items-center">
                          <Globe className="w-4 h-4 mr-2" />
                          Language
                        </label>
                        <select
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="input-field"
                        >
                          {languages.map((lang) => (
                            <option key={lang.value} value={lang.value} className="bg-gray-900 text-white">
                              {lang.flag} {lang.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Error Display */}
              {error && (
                <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center space-x-3">
                  <AlertCircle className="w-6 h-6 text-red-400 flex-shrink-0" />
                  <p className="text-red-300">{error}</p>
                </div>
              )}
            </div>
          </div>

          {/* Results Section */}
          <div className="lg:col-span-3">
            <div className="card animate-slide-in-right">
              <div className="flex items-center mb-8">
                <div className="w-12 h-12 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center mr-4">
                  <CheckCircle className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-3xl font-bold text-white">Results</h2>
              </div>
              
              {isRealTimeMode ? (
                <div className="space-y-6">
                  <div className="flex items-center space-x-3 text-sm text-white/60 bg-white/5 rounded-lg p-3">
                    <Mic className="w-4 h-4 text-cyan-400" />
                    <span>Real-time Transcription</span>
                    <span>•</span>
                    <span>Language: {language || 'auto-detected'}</span>
                  </div>
                  
                  <div className="bg-white/5 rounded-xl p-6 border border-white/10 min-h-[300px]">
                    {realTimeText ? (
                      <p className="text-white whitespace-pre-wrap leading-relaxed text-lg">{realTimeText}</p>
                    ) : (
                      <p className="text-white/50 text-center py-8">Start recording to see real-time transcription here</p>
                    )}
                  </div>
                  
                  {realTimeText && (
                    <div className="flex space-x-3">
                      <button
                        onClick={copyToClipboard}
                        className="btn-secondary flex items-center space-x-2 text-sm flex-1 justify-center"
                      >
                        <Copy className="w-4 h-4" />
                        <span>Copy</span>
                      </button>
                      
                      <button
                        onClick={downloadTranscription}
                        className="btn-secondary flex items-center space-x-2 text-sm flex-1 justify-center"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {result ? (
                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 text-sm text-white/60 bg-white/5 rounded-lg p-3">
                        <CheckCircle className="w-4 h-4 text-cyan-400" />
                        <span>Language: {result.language}</span>
                        <span>•</span>
                        <span>Transcription Complete</span>
                      </div>
                      
                      <div className="bg-white/5 rounded-xl p-6 border border-white/10 min-h-[300px]">
                        <p className="text-white whitespace-pre-wrap leading-relaxed text-lg">{result.transcription}</p>
                      </div>
                      
                      <div className="flex space-x-3">
                        <button
                          onClick={copyToClipboard}
                          className="btn-secondary flex items-center space-x-2 text-sm flex-1 justify-center"
                        >
                          <Copy className="w-4 h-4" />
                          <span>Copy</span>
                        </button>
                        
                        <button
                          onClick={downloadTranscription}
                          className="btn-secondary flex items-center space-x-2 text-sm flex-1 justify-center"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-white/50 py-12">
                      <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FileAudio className="w-10 h-10 text-white/30" />
                      </div>
                      <p className="text-lg font-medium text-white">Ready for transcription</p>
                      <p className="text-sm mt-2 text-white/60">Upload an audio file to see results here</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div className="mt-20">
          <h2 className="text-3xl font-bold text-center mb-12 text-white">Why Choose Whisper AI?</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center p-8 glass-effect rounded-2xl backdrop-blur-md">
              <div className="w-16 h-16 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Globe className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-4 text-white">99+ Languages</h3>
              <p className="text-white/80">Support for multiple languages with automatic detection</p>
            </div>
            
            <div className="text-center p-8 glass-effect rounded-2xl backdrop-blur-md">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <FileAudio className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-4 text-white">Multiple Formats</h3>
              <p className="text-white/80">Support for WAV, MP3, M4A, FLAC, OGG, and more</p>
            </div>
            
            <div className="text-center p-8 glass-effect rounded-2xl backdrop-blur-md">
              <div className="w-16 h-16 bg-gradient-to-r from-pink-500 via-cyan-500 to-purple-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-4 text-white">High Accuracy</h3>
              <p className="text-white/80">Powered by OpenAI's Whisper model for reliable results</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 