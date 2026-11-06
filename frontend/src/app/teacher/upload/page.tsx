"use client";

import { useState } from "react";
import { scopeText, useClassChoice } from "@/components/teacher/teacher";

/* Pick a mock test (PDF) or a revision sheet video for the class. Files are only chosen here, not uploaded. */
export default function UploadPage() {
  const { sel } = useClassChoice();
  const [mock, setMock] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  return (
    <section className="card tch-block">
      <h2>Mock test and revision video</h2>
      <p className="muted tch-lead">For {scopeText(sel)}.</p>
      <div className="tch-up">
        <div>
          <label className="tch-label" htmlFor="up-mock">Mock test (PDF)</label>
          <input id="up-mock" className="tch-file" type="file" accept="application/pdf" onChange={(e) => setMock(e.target.files?.[0] ?? null)} />
          {mock && <small className="muted">Chosen: {mock.name}</small>}
        </div>
        <div>
          <label className="tch-label" htmlFor="up-video">Revision sheet video</label>
          <input id="up-video" className="tch-file" type="file" accept="video/*" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
          {video && <small className="muted">Chosen: {video.name}</small>}
        </div>
      </div>
      <p className="notice" role="status">Files are only picked here, not uploaded. Upload needs a storage bucket and teacher permission rules.</p>
    </section>
  );
}
