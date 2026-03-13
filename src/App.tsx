import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, FileText, X, ChevronRight, Sparkles, Copy, RefreshCw, File as FileIcon, Check } from 'lucide-react';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Textarea } from './components/ui/textarea';
import { extractTextFromFile } from './lib/fileParser';
import { analyzeTone, generateTextWithTone, AnalysisResult } from './lib/gemini';
import { cn } from './lib/utils';

export default function App() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [files, setFiles] = useState<File[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  
  const [topic, setTopic] = useState('');
  const [length, setLength] = useState<'짧게' | '보통' | '길게'>('보통');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedText, setGeneratedText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFiles = Array.from(e.dataTransfer.files as FileList).filter(f => 
      f.name.endsWith('.txt') || f.name.endsWith('.md') || f.name.endsWith('.pdf') || f.name.endsWith('.docx') || f.name.endsWith('.pptx')
    );
    setFiles(prev => [...prev, ...droppedFiles]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      setFiles(prev => [...prev, ...selectedFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const startAnalysis = async () => {
    if (files.length === 0) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      let combinedText = '';
      for (const file of files) {
        const text = await extractTextFromFile(file);
        combinedText += text + '\n\n';
      }
      
      if (!combinedText.trim()) {
        throw new Error("파일에서 텍스트를 추출할 수 없습니다.");
      }

      // Limit text length to avoid token limits if necessary, though Gemini 1.5/3.0 has large context
      const result = await analyzeTone(combinedText.slice(0, 100000)); 
      setAnalysisResult(result);
      setStep(2);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "분석 중 오류가 발생했습니다.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async () => {
    if (!topic.trim() || !analysisResult) return;
    setIsGenerating(true);
    setError(null);
    try {
      const text = await generateTextWithTone(topic, length, analysisResult);
      setGeneratedText(text);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "글 생성 중 오류가 발생했습니다.");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(generatedText);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = generatedText;
        textArea.style.position = "absolute";
        textArea.style.left = "-999999px";
        document.body.prepend(textArea);
        textArea.select();
        try {
          document.execCommand('copy');
        } catch (error) {
          console.error('Fallback copy failed', error);
        } finally {
          textArea.remove();
        }
      }
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans selection:bg-zinc-200">
      <header className="border-b border-zinc-200 bg-white px-6 py-4 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center gap-2">
          <div className="bg-zinc-900 text-white p-1.5 rounded-lg">
            <Sparkles className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">말투 복사기</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 py-12">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="text-center space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight">어떤 말투를 따라할까요?</h2>
                <p className="text-zinc-500">분석할 텍스트 파일(txt, md, pdf, docx, pptx)을 업로드해주세요.</p>
              </div>

              <Card>
                <CardContent className="p-6">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleFileDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-zinc-200 rounded-xl p-12 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-zinc-50 hover:border-zinc-300 transition-colors"
                  >
                    <div className="bg-zinc-100 p-4 rounded-full">
                      <Upload className="w-8 h-8 text-zinc-500" />
                    </div>
                    <div className="text-center">
                      <p className="font-medium">클릭하거나 파일을 이곳으로 드래그하세요</p>
                      <p className="text-sm text-zinc-500 mt-1">지원 형식: TXT, MD, PDF, DOCX, PPTX</p>
                    </div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                      className="hidden"
                      multiple
                      accept=".txt,.md,.pdf,.docx,.pptx"
                    />
                  </div>

                  {files.length > 0 && (
                    <div className="mt-6 space-y-3">
                      <h4 className="text-sm font-medium text-zinc-700">업로드된 파일 ({files.length})</h4>
                      <div className="grid gap-2">
                        {files.map((file, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 bg-zinc-50 rounded-lg border border-zinc-100">
                            <div className="flex items-center gap-3 overflow-hidden">
                              <FileIcon className="w-5 h-5 text-zinc-400 shrink-0" />
                              <span className="text-sm truncate font-medium">{file.name}</span>
                              <span className="text-xs text-zinc-400 shrink-0">
                                {(file.size / 1024).toFixed(1)} KB
                              </span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFile(idx);
                              }}
                              className="p-1 hover:bg-zinc-200 rounded-md text-zinc-500 transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                      {error}
                    </div>
                  )}

                  <div className="mt-8 flex justify-end">
                    <Button
                      size="lg"
                      onClick={startAnalysis}
                      disabled={files.length === 0 || isAnalyzing}
                      className="w-full sm:w-auto"
                    >
                      {isAnalyzing ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          분석 중...
                        </>
                      ) : (
                        <>
                          분석 시작
                          <ChevronRight className="w-4 h-4 ml-2" />
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 2 && analysisResult && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="text-center space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight">말투 분석 완료</h2>
                <p className="text-zinc-500">작성자의 고유한 문체 특징을 파악했습니다.</p>
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                <Card className="md:col-span-2">
                  <CardHeader>
                    <CardTitle>주요 특징</CardTitle>
                    <CardDescription>{analysisResult.summary}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1.5 bg-zinc-100 border border-zinc-200 rounded-lg text-sm font-medium text-zinc-800"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-zinc-900 text-zinc-50 border-zinc-800">
                  <CardHeader>
                    <CardTitle className="text-zinc-100">원문 예시</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {analysisResult.examples.map((ex, idx) => (
                      <div key={idx} className="flex gap-3">
                        <div className="text-zinc-500 font-serif text-xl leading-none">"</div>
                        <p className="text-sm text-zinc-300 italic leading-relaxed">{ex}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              <div className="flex justify-between items-center">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  다시 분석하기
                </Button>
                <Button size="lg" onClick={() => setStep(3)}>
                  이 말투로 글 쓰기
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="text-center space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight">새로운 글 작성</h2>
                <p className="text-zinc-500">분석된 말투를 적용하여 새로운 글을 생성합니다.</p>
              </div>

              <Card>
                <CardContent className="p-6 space-y-6">
                  <div className="space-y-3">
                    <label className="text-sm font-medium text-zinc-700">어떤 주제로 글을 쓸까요?</label>
                    <Textarea
                      placeholder="예: 인공지능이 우리 삶에 미치는 영향에 대해..."
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="resize-none h-24"
                    />
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-medium text-zinc-700">글 길이</label>
                    <div className="flex gap-2">
                      {(['짧게', '보통', '길게'] as const).map((l) => (
                        <button
                          key={l}
                          onClick={() => setLength(l)}
                          className={cn(
                            "px-4 py-2 rounded-xl text-sm font-medium border transition-colors",
                            length === l
                              ? "bg-zinc-900 text-white border-zinc-900"
                              : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
                          )}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                      {error}
                    </div>
                  )}

                  <Button
                    size="lg"
                    className="w-full"
                    onClick={handleGenerate}
                    disabled={!topic.trim() || isGenerating}
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                        생성 중...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 mr-2" />
                        글 생성하기
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {generatedText && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="overflow-hidden border-zinc-200">
                    <div className="bg-zinc-50 border-b border-zinc-200 px-4 py-3 flex justify-between items-center">
                      <span className="text-sm font-medium text-zinc-600">생성된 결과물</span>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={handleGenerate} disabled={isGenerating}>
                          <RefreshCw className={cn("w-4 h-4 mr-2", isGenerating && "animate-spin")} />
                          다시 생성
                        </Button>
                        <Button variant="default" size="sm" onClick={copyToClipboard} disabled={isCopied}>
                          {isCopied ? (
                            <>
                              <Check className="w-4 h-4 mr-2" />
                              복사됨
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 mr-2" />
                              복사
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                    <CardContent className="p-6">
                      <div className="whitespace-pre-wrap text-zinc-800 leading-relaxed">
                        {generatedText}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
              
              <div className="flex justify-start">
                <Button variant="ghost" onClick={() => setStep(2)}>
                  뒤로 가기
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
