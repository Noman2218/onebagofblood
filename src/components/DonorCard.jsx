import { waLink } from '../constants';

export default function DonorCard({ d, need }) {
  const msg = `Assalam o Alaikum ${d.name}, ${need.group} blood ki emergency hai ${need.area} mein. Kya aap donate kar sakte hain? Shukriya.`;
  return (
    <div className="card">
      <div className="row">
        <span className="group">{d.bloodGroup}</span>
        <div>
          <strong>{d.name}</strong>
          <div className="muted">{d.area}{d.exact ? ' · exact match' : ' · compatible'}</div>
        </div>
      </div>
      <div className="actions">
        <a className="btn" href={`tel:${d.phone}`}>Call</a>
        <a className="btn wa" href={waLink(d.phone, msg)} target="_blank" rel="noreferrer">WhatsApp</a>
      </div>
    </div>
  );
}
