'use client'

import { useEffect, useState, type ComponentType } from 'react'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  disabled?: boolean
  minHeight?: number
}

interface CKEditorComponentProps {
  editor: unknown
  data: string
  disabled?: boolean
  config?: Record<string, unknown>
  onChange?: (_event: unknown, editor: { getData: () => string }) => void
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Enter formatted text, tables, or clinical notes...',
  disabled = false,
  minHeight = 160,
}: RichTextEditorProps) {
  const [editorModule, setEditorModule] = useState<{
    CKEditor: ComponentType<CKEditorComponentProps>
    ClassicEditor: unknown
  } | null>(null)

  useEffect(() => {
    let mounted = true
    Promise.all([
      import('@ckeditor/ckeditor5-react'),
      import('@ckeditor/ckeditor5-build-classic'),
    ])
      .then(([reactMod, classicMod]) => {
        if (!mounted) return
        setEditorModule({
          CKEditor: reactMod.CKEditor as ComponentType<CKEditorComponentProps>,
          ClassicEditor: (classicMod as { default?: unknown }).default ?? classicMod,
        })
      })
      .catch((error) => {
        console.error('Failed to load CKEditor:', error)
      })
    return () => {
      mounted = false
    }
  }, [])

  if (!editorModule) {
    return (
      <div
        className="form-control text-muted small d-flex align-items-center"
        style={{ minHeight }}
      >
        Loading rich text editor...
      </div>
    )
  }

  const { CKEditor, ClassicEditor } = editorModule

  return (
    <div className="pls-ckeditor-wrapper" style={{ ['--pls-ck-min-height' as string]: `${minHeight}px` }}>
      <CKEditor
        editor={ClassicEditor}
        data={value || ''}
        disabled={disabled}
        config={{
          placeholder,
          toolbar: [
            'heading',
            '|',
            'bold',
            'italic',
            'link',
            'bulletedList',
            'numberedList',
            '|',
            'insertTable',
            'blockQuote',
            '|',
            'undo',
            'redo',
          ],
          table: {
            contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells'],
          },
        }}
        onChange={(_event, editor) => {
          onChange(editor.getData())
        }}
      />
      <style jsx global>{`
        .pls-ckeditor-wrapper .ck-editor__editable_inline {
          min-height: var(--pls-ck-min-height, 160px);
          background-color: var(--theme-card-bg, #ffffff);
          color: var(--theme-text, #1e293b);
        }
        .pls-ckeditor-wrapper .ck-toolbar {
          border-color: var(--bs-border-color, #dee2e6) !important;
        }
        .pls-ckeditor-wrapper .ck-content table {
          border-collapse: collapse;
          width: 100%;
        }
        .pls-ckeditor-wrapper .ck-content table td,
        .pls-ckeditor-wrapper .ck-content table th {
          border: 1px solid #cbd5e1;
          padding: 4px 8px;
        }
      `}</style>
    </div>
  )
}
