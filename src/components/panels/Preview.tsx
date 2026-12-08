import { useEffect, useState } from "react"
import { readFile } from "@tauri-apps/plugin-fs"
import { PDFViewer } from "@embedpdf/react-pdf-viewer"
import { useFileStore } from "@/stores/useFileStore"

export const Preview = () => {
    const { mainFilePath, pdfVersion } = useFileStore()
    const [pdfUrl, setPdfUrl] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        let objectUrl: string | null = null

        const loadPdf = async () => {
            if (!mainFilePath) {
                setPdfUrl(null)
                return
            }

            // Only replace the extension; the project path itself may also
            // contain ".tex".
            const pdfPath = mainFilePath.replace(/\.tex$/i, ".pdf")
            if (!pdfPath.toLowerCase().endsWith(".pdf")) {
                setPdfUrl(null)
                return
            }

            try {
                const data = await readFile(pdfPath)
                if (cancelled) return

                const blob = new Blob([data], { type: "application/pdf" })
                objectUrl = URL.createObjectURL(blob)
                setPdfUrl(objectUrl)
            } catch {
                if (!cancelled) setPdfUrl(null)
            }
        }

        loadPdf()

        return () => {
            cancelled = true
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
        // pdfVersion changes after a successful build, which is when a new
        // PDF exists on disk.
    }, [mainFilePath, pdfVersion])

    if (!pdfUrl) return (
        <div className="w-full h-full flex justify-center items-center">
            <h1 className="text-text text-4xl w-full text-center">
                No Document
            </h1>
        </div>
    )

    return (
        <div className="w-full h-full overflow-hidden">
            <PDFViewer
                config={{
                    src: pdfUrl,
                    disabledCategories: [
                        "annotation",
                        "redaction",
                        "document-print",
                        "document-export",
                        "panel",
                        "document",
                        "page"
                    ],
                    theme: { preference: "dark" }
                }}
                style={{ height: "100%" }}
            />
        </div>
    )
}
