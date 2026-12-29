'use client'

import { useEffect, useState } from 'react'
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap'
import { toast } from 'sonner'
import styles from './report-settings.module.css'
import {
     DEFAULT_REPORT_SETTINGS,
     DEFAULT_RESULT_ENTRY_SETTINGS,
     mergeReportSettings,
     useReportSettings,
     type ReportSettings,
     type ResultEntrySettings,
} from '@/hooks/useReportSettings'
import { REPORT_FONT_OPTIONS } from '@/hooks/useLayoutPreference'

type NestedSection = 'companyInfo' | 'patientInfo' | 'testBody' | 'comments'

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
     const pickerValue = /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'
     return (
          <Form.Group>
               <Form.Label className="small fw-semibold">{label}</Form.Label>
               <div className="d-flex gap-2">
                    <Form.Control
                         type="color"
                         value={pickerValue}
                         onChange={event => onChange(event.target.value)}
                         style={{ width: 48, padding: 2 }}
                         aria-label={`${label} colour picker`}
                    />
                    <Form.Control value={value} onChange={event => onChange(event.target.value)} />
               </div>
          </Form.Group>
     )
}

function SwitchField({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
     return (
          <Form.Group>
               <Form.Check
                    type="switch"
                    id={id}
                    label={label}
                    checked={checked}
                    onChange={event => onChange(event.target.checked)}
               />
          </Form.Group>
     )
}

function FontFamilySelect({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
     const hasExactMatch = REPORT_FONT_OPTIONS.some(font => font.family === value)
     return (
          <Form.Group>
               <Form.Label className="small fw-semibold">{label}</Form.Label>
               <Form.Select value={value} onChange={event => onChange(event.target.value)}>
                    {!hasExactMatch && value ? (
                         <option value={value}>{value.split(',')[0].replace(/['"]/g, '')} (Current)</option>
                    ) : null}
                    {REPORT_FONT_OPTIONS.map(font => (
                         <option key={font.value} value={font.family}>
                              {font.label}
                         </option>
                    ))}
               </Form.Select>
          </Form.Group>
     )
}

export default function ReportSettingsPanel() {
     const { settings, resultEntrySettings, isLoading, isSaving, error, saveReportSettings, saveResultEntrySettings } = useReportSettings()
     const [draft, setDraft] = useState<ReportSettings>(DEFAULT_REPORT_SETTINGS)
     const [entryDraft, setEntryDraft] = useState<ResultEntrySettings>(DEFAULT_RESULT_ENTRY_SETTINGS)

     useEffect(() => { setDraft(mergeReportSettings(settings)) }, [settings])
     useEffect(() => { setEntryDraft({ ...DEFAULT_RESULT_ENTRY_SETTINGS, ...resultEntrySettings }) }, [resultEntrySettings])

     const setField = <K extends keyof ReportSettings>(key: K, value: ReportSettings[K]) => {
          setDraft(current => ({ ...current, [key]: value }))
     }
     const setNested = (section: NestedSection, key: string, value: string | number | boolean) => {
          setDraft(current => ({ ...current, [section]: { ...current[section], [key]: value } }) as ReportSettings)
     }
     const setEntryField = <K extends keyof ResultEntrySettings>(key: K, value: ResultEntrySettings[K]) => {
          setEntryDraft(current => ({ ...current, [key]: value }))
     }

     async function saveReport() {
          try {
               await saveReportSettings(draft)
               toast.success('Report settings saved')
          } catch (cause) {
               toast.error(cause instanceof Error ? cause.message : 'Unable to save report settings')
          }
     }

     async function saveEntry() {
          try {
               await saveResultEntrySettings(entryDraft)
               toast.success('Result entry settings saved')
          } catch (cause) {
               toast.error(cause instanceof Error ? cause.message : 'Unable to save result entry settings')
          }
     }

     if (isLoading) {
          return (
               <div className="d-flex align-items-center gap-2 text-muted">
                    <Spinner animation="border" size="sm" /> Loading report settings...
               </div>
          )
     }

     return (
          <div className="d-flex flex-column gap-3">
               {error && <Alert variant="danger" className="mb-0">{error}</Alert>}

               <Card className={styles.section}>
                    <Card.Header>
                         <Card.Title className="mb-1">Report Header & Typography</Card.Title>
                         <div className="text-muted small">Branding used on every laboratory report and printed result.</div>
                    </Card.Header>
                    <Card.Body>
                         <div className="row g-3">
                              <div className="col-md-6">
                                   <FontFamilySelect label="Report Font Family" value={draft.fontfamily} onChange={value => setField('fontfamily', value)} />
                              </div>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Company Header Layout</Form.Label>
                                   <Form.Select value={draft.companyInfo.headerType} onChange={event => setNested('companyInfo', 'headerType', event.target.value)}>
                                        <option value="default">Default</option>
                                        <option value="dondee">Dondee</option>
                                        <option value="fullwidth">Full width</option>
                                   </Form.Select>
                              </Form.Group>
                              <div className="col-md-3 d-flex align-items-center">
                                   <SwitchField id="company-breakname" label="Split facility name" checked={draft.companyInfo.breakname} onChange={value => setNested('companyInfo', 'breakname', value)} />
                              </div>
                              <div className="col-md-6">
                                   <FontFamilySelect label="Company Font Family" value={draft.companyInfo.fontFamily} onChange={value => setNested('companyInfo', 'fontFamily', value)} />
                              </div>
                              <div className="col-md-6">
                                   <FontFamilySelect label="Patient Information Font" value={draft.patientInfo.fontFamily} onChange={value => setNested('patientInfo', 'fontFamily', value)} />
                              </div>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Company Name Size (px)</Form.Label>
                                   <Form.Control type="number" min={8} max={40} value={draft.companyInfo.namefontsize} onChange={event => setNested('companyInfo', 'namefontsize', Number(event.target.value))} />
                              </Form.Group>
                              <div className="col-md-3">
                                   <ColorField label="Company Name Colour" value={draft.companyInfo.color} onChange={value => setNested('companyInfo', 'color', value)} />
                              </div>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Company Sub-name Size (px)</Form.Label>
                                   <Form.Control type="number" min={8} max={40} value={draft.companyInfo.subnameFontSize} onChange={event => setNested('companyInfo', 'subnameFontSize', Number(event.target.value))} />
                              </Form.Group>
                              <div className="col-md-3">
                                   <ColorField label="Company Sub-name Colour" value={draft.companyInfo.subnameColor} onChange={value => setNested('companyInfo', 'subnameColor', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Header Bar Background" value={draft.mainReportHeaderBgColor} onChange={value => setField('mainReportHeaderBgColor', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Header Bar Text" value={draft.mainReportHeaderColor} onChange={value => setField('mainReportHeaderColor', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Test Name Background" value={draft.testnameBackgroundColor} onChange={value => setField('testnameBackgroundColor', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Test Name Text" value={draft.testnameColor} onChange={value => setField('testnameColor', value)} />
                              </div>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Test Name Size (px)</Form.Label>
                                   <Form.Control type="number" min={8} max={40} value={draft.testnameFontSize} onChange={event => setField('testnameFontSize', Number(event.target.value))} />
                              </Form.Group>
                              <div className="col-md-3">
                                   <ColorField label="Table Header Background" value={draft.testTableHeaderBackgroundColor} onChange={value => setField('testTableHeaderBackgroundColor', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Table Header Text" value={draft.testTableHeaderTextColor} onChange={value => setField('testTableHeaderTextColor', value)} />
                              </div>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Table Header Size (px)</Form.Label>
                                   <Form.Control type="number" min={8} max={30} value={draft.testTableHeaderFontSize} onChange={event => setField('testTableHeaderFontSize', Number(event.target.value))} />
                              </Form.Group>
                         </div>
                    </Card.Body>
                    <Card.Footer className="bg-white d-flex justify-content-end">
                         <Button size="sm" onClick={saveReport} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Report Settings'}</Button>
                    </Card.Footer>
               </Card>

               <Card className={styles.section}>
                    <Card.Header>
                         <Card.Title className="mb-1">Result Table</Card.Title>
                         <div className="text-muted small">Column names, value styling and abnormal flag highlighting.</div>
                    </Card.Header>
                    <Card.Body>
                         <div className="row g-3">
                              <div className="col-md-4">
                                   <FontFamilySelect label="Body Font Family" value={draft.testBody.fontFamily} onChange={value => setNested('testBody', 'fontFamily', value)} />
                              </div>
                              <Form.Group className="col-md-4">
                                   <Form.Label className="small fw-semibold">Body Font Size (px)</Form.Label>
                                   <Form.Control type="number" min={8} max={30} value={draft.testBody.fontSize} onChange={event => setNested('testBody', 'fontSize', Number(event.target.value))} />
                              </Form.Group>
                              <div className="col-md-4">
                                   <ColorField label="Body Text Colour" value={draft.testBody.color} onChange={value => setNested('testBody', 'color', value)} />
                              </div>
                              {([
                                   ['trFirstColumnName', 'First Column'],
                                   ['trSecondColumnName', 'Second Column'],
                                   ['trThirdColumnName', 'Third Column'],
                                   ['trFourthColumnName', 'Fourth Column'],
                                   ['trFifthColumnName', 'Fifth Column'],
                              ] as const).map(([key, label]) => (
                                   <Form.Group className="col-md-4" key={key}>
                                        <Form.Label className="small fw-semibold">{label}</Form.Label>
                                        <Form.Control value={draft.testBody[key]} onChange={event => setNested('testBody', key, event.target.value)} />
                                   </Form.Group>
                              ))}
                              <div className="col-md-4 d-flex align-items-center">
                                   <SwitchField id="bolden-parameter" label="Bold parameter names" checked={draft.testBody.boldenParameter} onChange={value => setNested('testBody', 'boldenParameter', value)} />
                              </div>
                              <div className="col-md-4 d-flex align-items-center">
                                   <SwitchField id="bolden-value" label="Bold observed values" checked={draft.testBody.boldenValue} onChange={value => setNested('testBody', 'boldenValue', value)} />
                              </div>
                              <div className="col-md-4 d-flex align-items-center">
                                   <SwitchField id="bolden-units" label="Bold units" checked={draft.testBody.boldenUnits} onChange={value => setNested('testBody', 'boldenUnits', value)} />
                              </div>
                              <div className="col-md-3 d-flex align-items-center">
                                   <SwitchField id="highlight-flags" label="Highlight abnormal values" checked={draft.testBody.highlightFlags} onChange={value => setNested('testBody', 'highlightFlags', value)} />
                              </div>
                              <div className="col-md-3 d-flex align-items-center">
                                   <SwitchField id="flag-colours" label="Use flag colours" checked={draft.testBody.hasColorsForFlags} onChange={value => setNested('testBody', 'hasColorsForFlags', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="High Flag Colour" value={draft.testBody.hightFlagColor} onChange={value => setNested('testBody', 'hightFlagColor', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Low Flag Colour" value={draft.testBody.lowFlagColor} onChange={value => setNested('testBody', 'lowFlagColor', value)} />
                              </div>
                         </div>
                    </Card.Body>
                    <Card.Footer className="bg-white d-flex justify-content-end">
                         <Button size="sm" onClick={saveReport} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Report Settings'}</Button>
                    </Card.Footer>
               </Card>

               <Card className={styles.section}>
                    <Card.Header>
                         <Card.Title className="mb-1">Comments</Card.Title>
                         <div className="text-muted small">Formatting for clinical comments attached to a result.</div>
                    </Card.Header>
                    <Card.Body>
                         <div className="row g-3">
                              <div className="col-md-4">
                                   <FontFamilySelect label="Font Family" value={draft.comments.fontFamily} onChange={value => setNested('comments', 'fontFamily', value)} />
                              </div>
                              <Form.Group className="col-md-2">
                                   <Form.Label className="small fw-semibold">Font Size (px)</Form.Label>
                                   <Form.Control type="number" min={8} max={30} value={draft.comments.fontSize} onChange={event => setNested('comments', 'fontSize', Number(event.target.value))} />
                              </Form.Group>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Font Style</Form.Label>
                                   <Form.Select value={draft.comments.fontStyle} onChange={event => setNested('comments', 'fontStyle', event.target.value)}>
                                        <option value="normal">Normal</option>
                                        <option value="italic">Italic</option>
                                   </Form.Select>
                              </Form.Group>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Font Weight</Form.Label>
                                   <Form.Select value={draft.comments.fontWeight} onChange={event => setNested('comments', 'fontWeight', event.target.value)}>
                                        <option value="normal">Normal</option>
                                        <option value="bold">Bold</option>
                                   </Form.Select>
                              </Form.Group>
                              <Form.Group className="col-md-3">
                                   <Form.Label className="small fw-semibold">Text Align</Form.Label>
                                   <Form.Select value={draft.comments.textAlign} onChange={event => setNested('comments', 'textAlign', event.target.value)}>
                                        <option value="left">Left</option>
                                        <option value="center">Center</option>
                                        <option value="right">Right</option>
                                        <option value="justify">Justify</option>
                                   </Form.Select>
                              </Form.Group>
                              <div className="col-md-3">
                                   <ColorField label="Text Colour" value={draft.comments.color} onChange={value => setNested('comments', 'color', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Background" value={draft.comments.backgroundColor} onChange={value => setNested('comments', 'backgroundColor', value)} />
                              </div>
                              <div className="col-md-3">
                                   <ColorField label="Heading Colour" value={draft.comments.headingColor} onChange={value => setNested('comments', 'headingColor', value)} />
                              </div>
                              <div className="col-md-3 d-flex align-items-center">
                                   <SwitchField id="comments-heading" label="Show comments heading" checked={draft.comments.showHeading} onChange={value => setNested('comments', 'showHeading', value)} />
                              </div>
                         </div>
                    </Card.Body>
                    <Card.Footer className="bg-white d-flex justify-content-end">
                         <Button size="sm" onClick={saveReport} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Report Settings'}</Button>
                    </Card.Footer>
               </Card>

               <Card className={styles.section}>
                    <Card.Header>
                         <Card.Title className="mb-1">Report Sections</Card.Title>
                         <div className="text-muted small">Control which supporting sections appear on the printed laboratory report.</div>
                    </Card.Header>
                    <Card.Body>
                         <div className="row g-3">
                              <div className="col-md-4"><SwitchField id="include-signature" label="Entry and validator signature block" checked={draft.includeSignature} onChange={value => setField('includeSignature', value)} /></div>
                              <div className="col-md-4"><SwitchField id="include-watermark" label="Watermark" checked={draft.includeWatermark} onChange={value => setField('includeWatermark', value)} /></div>
                              <div className="col-md-4"><SwitchField id="include-barcode" label="Barcode" checked={draft.includeBarcode} onChange={value => setField('includeBarcode', value)} /></div>
                              <div className="col-md-4"><SwitchField id="show-method" label="Show method and instrumentation" checked={draft.showMethod} onChange={value => setField('showMethod', value)} /></div>
                              <div className="col-md-4"><SwitchField id="use-report-title" label="Use custom report title" checked={draft.useReportTitle} onChange={value => setField('useReportTitle', value)} /></div>
                              <div className="col-md-4"><SwitchField id="use-instrumentation" label="Include instrumentation" checked={draft.useInstrumentation} onChange={value => setField('useInstrumentation', value)} /></div>
                              <div className="col-md-4"><SwitchField id="individual-validations" label="Show individual validations" checked={draft.useIndividualValidations} onChange={value => setField('useIndividualValidations', value)} /></div>
                              <div className="col-md-4"><SwitchField id="general-validation" label="Show printed/verified by" checked={draft.useGeneraralValidation} onChange={value => setField('useGeneraralValidation', value)} /></div>
                              <div className="col-md-4"><SwitchField id="end-of-result" label="Show end of report marker" checked={draft.showEndOfResult} onChange={value => setField('showEndOfResult', value)} /></div>
                              <div className="col-md-4"><SwitchField id="include-limitations" label="Include limitations" checked={draft.includeLimitations} onChange={value => setField('includeLimitations', value)} /></div>
                              <Form.Group className="col-md-8">
                                   <Form.Label className="small fw-semibold">Limitations</Form.Label>
                                   <Form.Control as="textarea" rows={2} value={draft.limitations} onChange={event => setField('limitations', event.target.value)} disabled={!draft.includeLimitations} />
                              </Form.Group>
                         </div>
                    </Card.Body>
                    <Card.Footer className="bg-white d-flex justify-content-end">
                         <Button size="sm" onClick={saveReport} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Report Settings'}</Button>
                    </Card.Footer>
               </Card>

               <Card className={styles.section}>
                    <Card.Header>
                         <Card.Title className="mb-1">Result Entry Rules</Card.Title>
                         <div className="text-muted small">Locking and validation controls applied while entering results.</div>
                    </Card.Header>
                    <Card.Body>
                         <div className="row g-3">
                              <Form.Group className="col-md-4">
                                   <Form.Label className="small fw-semibold">Lock Results After (hours)</Form.Label>
                                   <Form.Control type="number" min={0} max={720} value={entryDraft.resultLockAfter24Hours} onChange={event => setEntryField('resultLockAfter24Hours', Number(event.target.value))} />
                              </Form.Group>
                              <Form.Group className="col-md-4">
                                   <Form.Label className="small fw-semibold">Minimum Validations</Form.Label>
                                   <Form.Control type="number" min={1} max={10} value={entryDraft.minimumResultValidation} onChange={event => setEntryField('minimumResultValidation', Number(event.target.value))} />
                              </Form.Group>
                              <Form.Group className="col-md-4">
                                   <Form.Label className="small fw-semibold">Maximum Validations</Form.Label>
                                   <Form.Control type="number" min={1} max={10} value={entryDraft.maximumResultValidation} onChange={event => setEntryField('maximumResultValidation', Number(event.target.value))} />
                              </Form.Group>
                              <div className="col-md-4"><SwitchField id="pin-entry" label="Require PIN on result entry" checked={entryDraft.isPinOnResultEntry === 1} onChange={value => setEntryField('isPinOnResultEntry', value ? 1 : 0)} /></div>
                              <div className="col-md-4"><SwitchField id="pin-view" label="Require PIN on result view after lock" checked={entryDraft.isPinOnResultViewAfter24Hours === 1} onChange={value => setEntryField('isPinOnResultViewAfter24Hours', value ? 1 : 0)} /></div>
                              <div className="col-md-4"><SwitchField id="show-past" label="Show past results during entry" checked={entryDraft.showPastTestResult === 1} onChange={value => setEntryField('showPastTestResult', value ? 1 : 0)} /></div>
                              <div className="col-md-4"><SwitchField id="show-tat" label="Show turnaround time analysis" checked={entryDraft.showTaTAnalysis === 1} onChange={value => setEntryField('showTaTAnalysis', value ? 1 : 0)} /></div>
                         </div>
                    </Card.Body>
                    <Card.Footer className="bg-white d-flex justify-content-end">
                         <Button size="sm" onClick={saveEntry} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Result Entry Settings'}</Button>
                    </Card.Footer>
               </Card>
          </div>
     )
}
