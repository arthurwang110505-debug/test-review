"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  Printer,
  RefreshCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { parsePageRange } from "@/lib/format";

type DocKind = "question" | "answer";

export function PdfViewer({
  examId,
  examTitle,
  hasAnswer,
  activeKind,
  onKindChange,
  printModalOpen,
  onPrintModalChange,
  onDownload,
}: {
  examId: string;
  examTitle: string;
  hasAnswer: boolean;
  activeKind: DocKind;
  onKindChange: (kind: DocKind) => void;
  printModalOpen: boolean;
  onPrintModalChange: (open: boolean) => void;
  onDownload: (kind: DocKind) => void;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const docCacheRef = useRef<Partial<Record<DocKind, PDFDocumentProxy>>>({});

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [scale, setScale] = useState(1.1);
  const [fitWidth, setFitWidth] = useState(true);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Print modal state
  const [printKind, setPrintKind] = useState<DocKind>(activeKind);
  const [printMode, setPrintMode] = useState<"all" | "custom">("all");
  const [printRangeText, setPrintRangeText] = useState("");
  const [printGrayscale, setPrintGrayscale] = useState(true);
  const [printError, setPrintError] = useState<string | null>(null);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const [printProgress, setPrintProgress] = useState("");
  const [printImages, setPrintImages] = useState<string[]>([]);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  useEffect(() => {
    return () => {
      // Cleanup cached PDF documents on unmount
      Object.values(docCacheRef.current).forEach((d) => {
        d?.cleanup().catch(() => undefined);
      });
      docCacheRef.current = {};
      document.body.classList.remove("is-printing-exam");
    };
  }, []);

  const [prevModalOpen, setPrevModalOpen] = useState(printModalOpen);
  if (printModalOpen !== prevModalOpen) {
    setPrevModalOpen(printModalOpen);
    if (printModalOpen) {
      setPrintKind(activeKind);
      setPrintError(null);
      setPrintMode("all");
    }
  }

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const loadPdfDocument = useCallback(
    async (kind: DocKind, forceReload = false): Promise<PDFDocumentProxy> => {
      if (!forceReload && docCacheRef.current[kind]) {
        return docCacheRef.current[kind]!;
      }
      const signedRes = await fetch(`/api/exams/${examId}/signed-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, download: false }),
      });
      const signedData = (await signedRes.json()) as {
        url?: string;
        error?: string;
      };
      if (!signedRes.ok || !signedData.url) {
        throw new Error(signedData.error || "無法取得 PDF 授權預覽連結。");
      }

      const fileRes = await fetch(signedData.url, {
        credentials: "include",
        cache: "no-store",
      });
      if (!fileRes.ok) {
        throw new Error("無法載入 PDF 檔案，請確認登入狀態或重新整理。");
      }
      const buffer = await fileRes.arrayBuffer();

      const pdfjsLib = await import("pdfjs-dist");
      if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      }

      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
      });
      const loadedDoc = await loadingTask.promise;
      if (docCacheRef.current[kind]) {
        docCacheRef.current[kind]?.cleanup().catch(() => undefined);
      }
      docCacheRef.current[kind] = loadedDoc;
      return loadedDoc;
    },
    [examId]
  );

  // Reset viewer state when switching active document or triggering reload
  const loadKey = `${activeKind}:${reloadNonce}`;
  const [prevLoadKey, setPrevLoadKey] = useState(loadKey);
  if (loadKey !== prevLoadKey) {
    setPrevLoadKey(loadKey);
    setLoading(true);
    setError(null);
    setPageNum(1);
    setPageInput("1");
  }

  // Load current active document
  useEffect(() => {
    let cancelled = false;

    loadPdfDocument(activeKind, reloadNonce > 0)
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "載入 PDF 時發生未知錯誤。"
        );
        setPdfDoc(null);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeKind, loadPdfDocument, reloadNonce]);

  // Render active page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !stageRef.current) return;
    let cancelled = false;

    async function render() {
      if (!pdfDoc || !canvasRef.current || !stageRef.current) return;
      setRendering(true);
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore cancel error
          }
          renderTaskRef.current = null;
        }

        const safePage = Math.min(Math.max(1, pageNum), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;

        let effectiveScale = scale;
        if (fitWidth) {
          const baseViewport = page.getViewport({ scale: 1 });
          const containerWidth = Math.max(
            280,
            stageRef.current.clientWidth - 40
          );
          effectiveScale = Math.min(
            2.0,
            Math.max(0.55, containerWidth / baseViewport.width)
          );
        }

        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        const task = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        renderTaskRef.current = task;
        await task.promise;
      } catch (err: unknown) {
        const name = (err as { name?: string })?.name;
        if (name !== "RenderingCancelledException" && !cancelled) {
          console.error("[PdfViewer] render error:", err);
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    render();

    const handleResize = () => {
      if (fitWidth) render();
    };
    window.addEventListener("resize", handleResize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleResize);
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNum, scale, fitWidth, isFullscreen]);

  // Keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (printModalOpen) return;
      if (e.key === "ArrowLeft" && pageNum > 1) {
        const next = pageNum - 1;
        setPageNum(next);
        setPageInput(String(next));
      } else if (e.key === "ArrowRight" && pageNum < numPages) {
        const next = pageNum + 1;
        setPageNum(next);
        setPageInput(String(next));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pageNum, numPages, printModalOpen]);

  function goToPage(target: number) {
    if (!numPages) return;
    const clamped = Math.min(Math.max(1, target), numPages);
    setPageNum(clamped);
    setPageInput(String(clamped));
  }

  async function toggleFullscreen() {
    if (!wrapperRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await wrapperRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen unsupported or blocked
    }
  }

  async function executePrint() {
    setPrintError(null);
    setPreparingPrint(true);
    setPrintProgress("正在讀取考卷 PDF...");

    try {
      const targetDoc = await loadPdfDocument(printKind);
      let pagesToPrint: number[] = [];
      if (printMode === "all") {
        pagesToPrint = Array.from(
          { length: targetDoc.numPages },
          (_, i) => i + 1
        );
      } else {
        const parsed = parsePageRange(printRangeText, targetDoc.numPages);
        if (parsed.error) {
          setPrintError(parsed.error);
          setPreparingPrint(false);
          setPrintProgress("");
          return;
        }
        pagesToPrint = parsed.pages;
      }

      const renderedUrls: string[] = [];
      for (let i = 0; i < pagesToPrint.length; i++) {
        const p = pagesToPrint[i];
        setPrintProgress(
          `正在準備高解析 A4 頁面（${i + 1} / ${pagesToPrint.length}）...`
        );
        const page = await targetDoc.getPage(p);
        // 2.2x renders crisp ~160–200 DPI for A4 without exhausting browser memory
        const viewport = page.getViewport({ scale: 2.2 });
        const offscreen = document.createElement("canvas");
        offscreen.width = Math.floor(viewport.width);
        offscreen.height = Math.floor(viewport.height);
        const ctx = offscreen.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, offscreen.width, offscreen.height);
        await page.render({ canvasContext: ctx, viewport, canvas: offscreen })
          .promise;
        renderedUrls.push(offscreen.toDataURL("image/png"));
      }

      setPrintImages(renderedUrls);
      setPreparingPrint(false);
      setPrintProgress("");
      onPrintModalChange(false);

      // Activate dedicated print sheet container & invoke native print dialog
      document.body.classList.add("is-printing-exam");
      const cleanup = () => {
        document.body.classList.remove("is-printing-exam");
        window.removeEventListener("afterprint", cleanup);
      };
      window.addEventListener("afterprint", cleanup);

      // Give React & browser a moment to paint data-URL images into #exam-print-root
      setTimeout(() => {
        window.print();
        // Safety fallback in case browser doesn't fire afterprint
        setTimeout(() => {
          document.body.classList.remove("is-printing-exam");
        }, 4000);
      }, 250);
    } catch (err: unknown) {
      setPrintError(
        err instanceof Error ? err.message : "準備列印頁面時發生錯誤。"
      );
      setPreparingPrint(false);
      setPrintProgress("");
    }
  }

  return (
    <>
      <div
        ref={wrapperRef}
        className={`print-hide flex flex-col rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs ${
          isFullscreen ? "fixed inset-0 z-50 rounded-none border-0" : ""
        }`}
      >
        {/* Document Switcher & Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-slate-50 border-b border-slate-200">
          {/* Question / Answer Switcher */}
          <div className="inline-flex items-center rounded-xl bg-slate-200/70 p-0.5">
            <button
              type="button"
              onClick={() => onKindChange("question")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeKind === "question"
                  ? "bg-white text-[#1E3A5F] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              題目卷
            </button>
            {hasAnswer && (
              <button
                type="button"
                onClick={() => onKindChange("answer")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeKind === "answer"
                    ? "bg-white text-amber-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" />
                答案卷
              </button>
            )}
          </div>

          {/* Page Navigation */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pageNum <= 1 || loading}
              onClick={() => goToPage(pageNum - 1)}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="上一頁"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(pageInput);
                if (Number.isInteger(parsed)) goToPage(parsed);
                else setPageInput(String(pageNum));
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-600 tabular-nums"
            >
              <input
                type="text"
                inputMode="numeric"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => {
                  const parsed = Number(pageInput);
                  if (Number.isInteger(parsed)) goToPage(parsed);
                  else setPageInput(String(pageNum));
                }}
                aria-label="目前頁碼"
                className="w-10 h-8 text-center rounded-lg border border-slate-200 bg-white text-slate-900 font-semibold focus:border-[#1E3A5F] outline-none"
              />
              <span className="text-slate-400">/</span>
              <span className="font-medium text-slate-700">
                {numPages || "—"}
              </span>
            </form>
            <button
              type="button"
              disabled={pageNum >= numPages || loading}
              onClick={() => goToPage(pageNum + 1)}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="下一頁"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Zoom & Quick Actions */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setFitWidth(false);
                setScale((s) => Math.max(0.5, Number((s - 0.15).toFixed(2))));
              }}
              title="縮小"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <select
              aria-label="縮放比例"
              value={fitWidth ? "fit" : String(Math.round(scale * 100))}
              onChange={(e) => {
                if (e.target.value === "fit") {
                  setFitWidth(true);
                } else {
                  setFitWidth(false);
                  setScale(Number(e.target.value) / 100);
                }
              }}
              className="h-8 px-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none tabular-nums"
            >
              <option value="fit">符合寬度</option>
              <option value="75">75%</option>
              <option value="100">100%</option>
              <option value="125">125%</option>
              <option value="150">150%</option>
              <option value="200">200%</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setFitWidth(false);
                setScale((s) => Math.min(2.4, Number((s + 0.15).toFixed(2))));
              }}
              title="放大"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <span className="h-5 w-px bg-slate-200 mx-1 hidden sm:inline-block" />

            <button
              type="button"
              onClick={() => onDownload(activeKind)}
              title="下載目前 PDF"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onPrintModalChange(true)}
              title="列印（A4 / 黑白）"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "退出全螢幕" : "全螢幕預覽"}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Canvas Stage */}
        <div
          ref={stageRef}
          className={`relative flex-1 overflow-auto bg-[#E8ECF1] flex justify-center items-start p-4 sm:p-5 ${
            isFullscreen ? "h-[calc(100vh-56px)]" : "min-h-[540px] max-h-[82vh]"
          }`}
        >
          {loading ? (
            <div className="my-auto flex flex-col items-center gap-3 text-slate-500 py-20">
              <Loader2 className="h-8 w-8 animate-spin text-[#1E3A5F]" />
              <p className="text-sm font-medium">正在載入受保護的 PDF 檔案...</p>
            </div>
          ) : error ? (
            <div className="my-auto max-w-sm text-center bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
              <AlertCircle className="h-8 w-8 text-rose-500 mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-slate-900 mb-1">
                PDF 載入失敗
              </p>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                {error}
              </p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#152A45] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                重新載入
              </button>
            </div>
          ) : (
            <div className="relative inline-block shadow-lg shadow-slate-900/15 bg-white">
              <canvas ref={canvasRef} className="block" />
              {rendering && (
                <div className="absolute inset-0 bg-white/40 flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1E3A5F]" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom quick hint bar */}
        <div className="px-4 py-2 bg-white border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span className="truncate">
            目前檢視：{activeKind === "answer" ? "參考答案卷" : "題目卷"}（可使用鍵盤 ← → 換頁）
          </span>
          <span className="shrink-0 tabular-nums">
            第 {pageNum} 頁 / 共 {numPages || "—"} 頁
          </span>
        </div>
      </div>

      {/* Dedicated A4 Print Modal */}
      {printModalOpen && (
        <div
          className="print-hide fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-modal-title"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => !preparingPrint && onPrintModalChange(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Printer className="h-5 w-5 text-[#1E3A5F]" />
                <h3
                  id="print-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  考卷列印設定（A4）
                </h3>
              </div>
              <button
                type="button"
                disabled={preparingPrint}
                onClick={() => onPrintModalChange(false)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="關閉列印視窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                {examTitle}
              </p>

              {/* Document Selection */}
              {hasAnswer && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    列印檔案
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPrintKind("question")}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                        printKind === "question"
                          ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      題目卷
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintKind("answer")}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                        printKind === "answer"
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      答案卷
                    </button>
                  </div>
                </div>
              )}

              {/* Page Range Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  列印頁數
                </label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="printMode"
                      checked={printMode === "all"}
                      onChange={() => setPrintMode("all")}
                      className="text-[#1E3A5F] focus:ring-[#1E3A5F]"
                    />
                    <span className="text-sm text-slate-800">
                      全部頁面
                      {printKind === activeKind && numPages > 0
                        ? `（共 ${numPages} 頁）`
                        : ""}
                    </span>
                  </label>
                  <label className="flex flex-col gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="printMode"
                        checked={printMode === "custom"}
                        onChange={() => setPrintMode("custom")}
                        className="text-[#1E3A5F] focus:ring-[#1E3A5F]"
                      />
                      <span className="text-sm text-slate-800">指定頁數</span>
                    </span>
                    {printMode === "custom" && (
                      <input
                        type="text"
                        value={printRangeText}
                        onChange={(e) => setPrintRangeText(e.target.value)}
                        placeholder="例如：1-2, 4"
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-[#1E3A5F] outline-none"
                      />
                    )}
                  </label>
                </div>
              </div>

              {/* Black & White Toggle */}
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/80 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    黑白省墨列印
                  </p>
                  <p className="text-[11px] text-slate-500">
                    自動轉為高對比灰階，適合影印機與紙本練習
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={printGrayscale}
                  onChange={(e) => setPrintGrayscale(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F]"
                />
              </label>

              <div className="rounded-xl bg-blue-50/70 border border-blue-100 px-3.5 py-2.5 text-[11px] text-[#1E3A5F] leading-relaxed">
                ✓ 紙張格式：<strong>A4 直式（210 × 297 mm）</strong>，保留原始考卷比例與排版。
                <br />✓ 列印時將自動隱藏網站導覽列、側邊欄與所有操作按鈕。
              </div>

              {printError && (
                <p className="text-xs text-rose-600 flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {printError}
                </p>
              )}

              {preparingPrint && (
                <div className="flex items-center gap-2 text-xs text-[#1E3A5F] font-medium">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  <span>{printProgress}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-100">
              <button
                type="button"
                disabled={preparingPrint}
                onClick={() => onPrintModalChange(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={preparingPrint}
                onClick={executePrint}
                className="h-10 px-5 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {preparingPrint ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                {preparingPrint ? "準備中..." : "開始列印"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print-only Portal mounted directly on document.body so all app chrome is hidden */}
      {mounted &&
        printImages.length > 0 &&
        createPortal(
          <div
            id="exam-print-root"
            className={printGrayscale ? "print-grayscale" : ""}
          >
            {printImages.map((src, idx) => (
              <div key={idx} className="print-page-sheet">
                <img src={src} alt={`列印第 ${idx + 1} 頁`} />
              </div>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
