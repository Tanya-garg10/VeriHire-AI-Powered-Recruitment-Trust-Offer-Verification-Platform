import React, { useState } from 'react';
import { User, ShieldCheck } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';

export const ProfilePage: React.FC = () => {
  const {
    currentUser,
    candidateProfile,
    hrProfiles,
    updateCandidateProfile,
    updateHrProfile,
  } = useVeriHire();

  const [fullName, setFullName] = useState(candidateProfile.fullName || currentUser?.displayName || '');
  const [headline, setHeadline] = useState(candidateProfile.headline || '');
  const [location, setLocation] = useState(candidateProfile.location || '');
  const [phone, setPhone] = useState(candidateProfile.phone || '');
  const [linkedinUrl, setLinkedinUrl] = useState(candidateProfile.linkedinUrl || '');

  const myHr = hrProfiles.find((h) => h.uid === currentUser?.uid) || hrProfiles[0];
  const [hrEmail, setHrEmail] = useState(myHr?.corporateEmail || currentUser?.email || '');
  const [hrTitle, setHrTitle] = useState(myHr?.title || '');

  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    if (currentUser?.role === 'hr') {
      const domain = hrEmail.includes('@') ? hrEmail.split('@')[1] : '';
      await updateHrProfile({
        fullName,
        corporateEmail: hrEmail,
        corporateDomain: domain,
        title: hrTitle,
      });
    } else {
      await updateCandidateProfile({
        fullName,
        headline,
        location,
        phone,
        linkedinUrl,
      });
    }
    setSaved(true);
  };

  return (
    <WorkspaceLayout
      title="User Profile & Identity"
      subtitle="Manage your private contact details and workspace role credentials."
      breadcrumb="Profile"
    >
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassCard tone="lavender" className="lg:col-span-4 p-6 space-y-4 h-fit">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-sm bg-[#111A35] border border-[#111A35] flex items-center justify-center text-[#C5F36A]">
              <User className="w-6 h-6" />
            </div>
            <div>
              <div className="text-base font-display font-extrabold text-[#111A35]">{currentUser?.displayName}</div>
              <div className="text-xs font-mono text-[#111A35]/70">{currentUser?.email}</div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#111A35]/20 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#111A35]/70">Active Role</span>
              <span className="text-[#111A35] font-bold capitalize">{currentUser?.role.replace('_', ' ')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#111A35]/70">Account Verification</span>
              <VerificationBadge status={currentUser?.identityVerified ? 'verified' : 'pending'} />
            </div>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-8 p-6 space-y-5">
          <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4 text-[#345BFF]" />
            <span>Profile & Identity Details</span>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#111A35]/75">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                />
              </div>
              {currentUser?.role === 'hr' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#111A35]/75">Corporate Email</label>
                  <input
                    type="email"
                    value={hrEmail}
                    onChange={(e) => setHrEmail(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#111A35]/75">Professional Headline</label>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                  />
                </div>
              )}
            </div>

            {currentUser?.role === 'hr' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#111A35]/75">HR Title</label>
                <input
                  type="text"
                  value={hrTitle}
                  onChange={(e) => setHrTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                />
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#111A35]/75">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#111A35]/75">Phone (Private)</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#111A35]/75">LinkedIn URL</label>
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className="px-5 py-2.5 rounded-sm vh-btn-primary text-xs font-bold"
            >
              Save Profile
            </button>
            {saved && (
              <div className="p-2.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                Profile updated successfully.
              </div>
            )}
          </form>
        </GlassCard>
      </div>
    </WorkspaceLayout>
  );
};
