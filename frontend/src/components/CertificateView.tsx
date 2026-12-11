import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Printer, Sprout } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/primitives'
import { fmtDate } from '@/lib/utils'

export function CertificateModal({ cert, name, onClose }: { cert: { title: string; code: string; issuedAt: string; hours: number }; name: string; onClose: () => void }) {
  const [qr, setQr] = useState('')
  useEffect(() => { QRCode.toDataURL(`${location.origin}/verify?code=${encodeURIComponent(cert.code)}`, { margin: 1, width: 160, color: { dark: '#12432d' } }).then(setQr) }, [cert.code])
  return (
    <Modal open onOpenChange={o => !o && onClose()} wide title="Certificate" description={cert.code}>
      <div id="certificate-print" className="rounded-xl border-4 border-double border-brand-600 bg-gradient-to-br from-white to-brand-50 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white"><Sprout className="h-6 w-6" /></div>
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.3em] text-brand-700">CivicCare — Campus Green Network</p>
        <h2 className="mt-3 text-3xl font-bold">Certificate of Participation</h2>
        <p className="mt-5 text-sm text-muted">This is to certify that</p>
        <p className="mt-1 font-display text-3xl font-extrabold text-brand-800">{name}</p>
        <p className="mt-3 text-sm text-muted">has completed {cert.hours} verified hour{cert.hours === 1 ? '' : 's'} of environmental service in</p>
        <p className="mt-1 text-lg font-semibold">{cert.title}</p>
        <div className="mt-6 flex items-end justify-between text-left text-xs text-muted">
          <div><div>Issued {fmtDate(cert.issuedAt)}</div><div className="font-mono">ID: {cert.code}</div></div>
          {qr && <img src={qr} alt={`QR code to verify certificate ${cert.code}`} className="h-20 w-20" />}
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Close</Button>
        <Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print / Save as PDF</Button></div>
      <style>{`@media print{body *{visibility:hidden}#certificate-print,#certificate-print *{visibility:visible}#certificate-print{position:fixed;inset:0;margin:2rem}}`}</style>
    </Modal>
  )
}
