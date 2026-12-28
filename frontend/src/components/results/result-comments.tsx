import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Button, Form, Spinner } from 'react-bootstrap'
import { MessageSquarePlus, Trash2 } from 'lucide-react'
import { customDelete, customFetch, customPost } from '@/lib/api'
import { RichTextEditor } from '@/components/editor/RichTextEditor'
import { ReportContent } from '@/components/reports/laboratory-report/report-rich-text'
import { toast } from 'sonner'

export interface ResultComment {
	id: number
	comment: string
	commentedByName?: string
	commentedAt?: string
	createdAt?: string
}

interface CommentsResponse {
	comments: ResultComment[]
}

interface ResultCommentsProps {
	serviceId: number | string
	disabled?: boolean
	canDelete?: boolean
}

const formatCommentDate = (comment: ResultComment) => {
	const raw = comment.commentedAt || comment.createdAt
	if (!raw) return ''
	const parsed = new Date(raw)
	return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleString()
}

export function ResultComments({ serviceId, disabled = false, canDelete = false }: ResultCommentsProps) {
	const [comments, setComments] = useState<ResultComment[]>([])
	const [isLoading, setIsLoading] = useState(true)
	const [isPosting, setIsPosting] = useState(false)
	const [deletingId, setDeletingId] = useState<number | null>(null)
	const [draft, setDraft] = useState('')

	const loadComments = useCallback(async () => {
		if (!serviceId) return
		setIsLoading(true)
		try {
			const response = await customFetch<CommentsResponse>({ path: `/testresults/${serviceId}/comments` })
			setComments(response.comments || [])
		} catch (error) {
			console.error('Unable to load result comments', error)
		} finally {
			setIsLoading(false)
		}
	}, [serviceId])

	useEffect(() => {
		if (disabled) {
			setComments([])
			setIsLoading(false)
			return
		}
		loadComments()
	}, [disabled, loadComments])

	const hasDraftContent = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0

	const handleAdd = async (event: FormEvent) => {
		event.preventDefault()
		const text = draft.trim()
		if (!hasDraftContent(text) || disabled) return
		setIsPosting(true)
		try {
			const response = await customPost<{ success: boolean; comment: ResultComment }>({
				path: `/testresults/${serviceId}/comments`,
				body: { comment: text },
			})
			if (response.comment) {
				setComments((previous) => [...previous, response.comment])
			} else {
				await loadComments()
			}
			setDraft('')
			toast.success('Comment added')
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Unable to add comment')
		} finally {
			setIsPosting(false)
		}
	}

	const handleDelete = async (commentId: number) => {
		if (!window.confirm('Delete this comment?')) return
		setDeletingId(commentId)
		try {
			await customDelete<{ success: boolean }>({ path: `/testresults/${serviceId}/comments/${commentId}` })
			setComments((previous) => previous.filter((comment) => comment.id !== commentId))
			toast.success('Comment deleted')
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Unable to delete comment')
		} finally {
			setDeletingId(null)
		}
	}

	return (
		<div
			className="mt-3 p-3 rounded border"
			style={{
				backgroundColor: 'var(--theme-card-bg, #ffffff)',
				borderColor: 'var(--bs-border-color, #d5d9de)',
			}}
		>
			<div className="d-flex align-items-center gap-2 fw-semibold mb-2 pb-2 border-bottom">
				<MessageSquarePlus size={16} />
				<span>Comments</span>
			</div>

			{isLoading ? (
				<div className="d-flex align-items-center gap-2 text-muted small">
					<Spinner animation="border" size="sm" /> Loading comments...
				</div>
			) : comments.length === 0 ? (
				<p className="text-muted small mb-2">No comments recorded for this result.</p>
			) : (
				<ul className="list-unstyled mb-3">
					{comments.map((comment) => (
						<li key={comment.id} className="border-bottom pb-2 mb-2">
							<div className="d-flex justify-content-between align-items-start gap-2">
								<div>
									<div className="small text-muted">
										{comment.commentedByName || 'Unknown user'}
										{formatCommentDate(comment) ? ` · ${formatCommentDate(comment)}` : ''}
									</div>
									<div className="mt-1">
										<ReportContent value={comment.comment} />
									</div>
								</div>
								{canDelete && (
									<Button
										variant="outline-danger"
										size="sm"
										title="Delete comment"
										disabled={deletingId === comment.id}
										onClick={() => handleDelete(comment.id)}
									>
										<Trash2 size={14} />
									</Button>
								)}
							</div>
						</li>
					))}
				</ul>
			)}

			<Form onSubmit={handleAdd}>
				<RichTextEditor
					value={draft}
					onChange={setDraft}
					disabled={disabled}
					placeholder={disabled ? 'Save the result before adding comments' : 'Add a clinical comment or table for the report...'}
					minHeight={120}
				/>
				<div className="d-flex justify-content-end align-items-center mt-2">
					<Button type="submit" size="sm" variant="outline-primary" disabled={disabled || isPosting || !hasDraftContent(draft)}>
						{isPosting ? <Spinner animation="border" size="sm" /> : 'Add comment'}
					</Button>
				</div>
			</Form>
		</div>
	)
}
