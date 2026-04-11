import { useEffect, useState } from "react";
import { useAuth } from "@context/authContext";
import { Input } from "@ui/input";
import { Button } from "@ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@ui/card";
import { Spinner } from "@components/ui/spinner";
import { getUserById, updateProfile, uploadAvatar, deleteAvatar } from "@services/userService";
import { changePassword, enable2FA, verify2FA, disable2FA } from "@services/authService";
import { Save } from "lucide-react";

const accessibilityOptions = [
  { value: "wheelchair", label: "Wheelchair" },
  { value: "visual", label: "Visual" },
  { value: "hearing", label: "Hearing" },
  { value: "cognitive", label: "Cognitive" },
];

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [profile, setProfile] = useState(null);

  const points = profile?.stats?.points ?? 0;
  const level = profile?.stats?.level ?? "Novice";
  const progress = profile?.stats?.progress ?? 0;
  const nextLevel = profile?.stats?.nextLevel ?? "Contributor";
  const nextLevelPoints = profile?.stats?.nextLevelPoints ?? 100;
  const badges = profile?.stats?.badges || [];

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [accessibilityNeeds, setAccessibilityNeeds] = useState([]);

  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  const [is2FAEnabled, setIs2FAEnabled] = useState(false);
  const [twoFASetup, setTwoFASetup] = useState(null);
  const [twoFAToken, setTwoFAToken] = useState("");
  const [disablePassword, setDisablePassword] = useState("");

  const [savingAvatar, setSavingAvatar] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [twoFALoading, setTwoFALoading] = useState(false);
  const [disable2FALoading, setDisable2FALoading] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      if (!user?.id) return;
      setLoading(true);
      try {
        const res = await getUserById(user.id);
        const data = res.data.data;
        setProfile(data);
        setFirstName(data.firstName || "");
        setLastName(data.lastName || "");
        setPhone(data.phone || "");
        setAccessibilityNeeds(data.accessibilityNeeds || []);
        setIs2FAEnabled(Boolean(data.isEnable2FA));
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load profile.");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [user]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return;
    }

    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  const handleCheckboxChange = (value) => {
    setAccessibilityNeeds((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  };

  const clearMessages = () => {
    setError("");
    setSuccess("");
    setPasswordMessage("");
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    clearMessages();
    setSaving(true);

    try {
      const res = await updateProfile({
        firstName,
        lastName,
        phone,
        accessibilityNeeds,
      });

      setProfile(res.data.data);
      updateUser({ firstName: res.data.data.firstName, lastName: res.data.data.lastName });
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (event) => {
    event.preventDefault();
    clearMessages();
    if (!avatarFile) {
      setError("Please select an image to upload.");
      return;
    }

    setSavingAvatar(true);
    try {
      const res = await uploadAvatar(avatarFile);
      const avatarUrl = res.data.data.avatar;
      setProfile((current) => ({
        ...current,
        profile: {
          ...current.profile,
          avatar: avatarUrl,
        },
      }));
      updateUser({ avatar: avatarUrl });
      setAvatarFile(null);
      setSuccess("Profile photo updated.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to upload avatar.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleAvatarRemove = async () => {
    clearMessages();
    setSavingAvatar(true);
    try {
      await deleteAvatar();
      setProfile((current) => ({
        ...current,
        profile: {
          ...current.profile,
          avatar: null,
          avatarFileId: null,
        },
      }));
      updateUser({ avatar: null });
      setSuccess("Profile photo removed.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to remove avatar.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    clearMessages();
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage("Please fill in all password fields.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage("New password and confirm password do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password changed successfully.");
    } catch (err) {
      setPasswordMessage(err.response?.data?.message || "Unable to change password.");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleEnable2FA = async () => {
    clearMessages();
    setTwoFALoading(true);
    try {
      const res = await enable2FA();
      setTwoFASetup({
        qrCode: res.data.data.qr_code,
        secret: res.data.data.secret,
      });
      setSuccess("Scan the QR code with your authenticator app and enter the verification code.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to start 2FA setup.");
    } finally {
      setTwoFALoading(false);
    }
  };

  const handleVerify2FA = async (event) => {
    event.preventDefault();
    clearMessages();
    if (!twoFAToken) {
      setError("Enter a 2FA code from your authenticator app.");
      return;
    }

    setTwoFALoading(true);
    try {
      await verify2FA({ userId: user.id, token: twoFAToken, fromSettings: true });
      setTwoFASetup(null);
      setTwoFAToken("");
      setIs2FAEnabled(true);
      setProfile((current) => ({ ...current, isEnable2FA: true }));
      setSuccess("Two-factor authentication enabled.");
    } catch (err) {
      setError(err.response?.data?.message || "Invalid 2FA code.");
    } finally {
      setTwoFALoading(false);
    }
  };

  const handleDisable2FA = async (event) => {
    event.preventDefault();
    clearMessages();
    if (!disablePassword) {
      setError("Enter your current password to disable 2FA.");
      return;
    }

    setDisable2FALoading(true);
    try {
      await disable2FA(disablePassword);
      setIs2FAEnabled(false);
      setProfile((current) => ({ ...current, isEnable2FA: false }));
      setDisablePassword("");
      setSuccess("Two-factor authentication disabled.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to disable 2FA.");
    } finally {
      setDisable2FALoading(false);
    }
  };

  const avatarUrl = avatarPreview || profile?.profile?.avatar;

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6">
        <Spinner />
      </div>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-muted px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-foreground">My Profile</h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Update your account details, accessibility needs, profile photo, password, and two-factor authentication settings.
          </p>
        </div>

        <Card className="space-y-4 p-6">
          <CardHeader>
            <CardTitle>Gamification stats</CardTitle>
            <CardDescription>Track your points, level, and achievements for accessibility contributions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-3xl border border-border bg-background p-4 text-center">
                <p className="text-sm text-muted-foreground">Points</p>
                <p className="mt-2 text-3xl font-semibold text-foreground">{points}</p>
              </div>
              <div className="rounded-3xl border border-border bg-background p-4 text-center">
                <p className="text-sm text-muted-foreground">Level</p>
                <p className="mt-2 text-3xl font-semibold text-foreground">{level}</p>
              </div>
              <div className="rounded-3xl border border-border bg-background p-4 text-center">
                <p className="text-sm text-muted-foreground">Next milestone</p>
                <p className="mt-2 text-base font-semibold text-foreground">{nextLevel} ({nextLevelPoints} pts)</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm font-medium text-foreground">
                <span>Progress to next level</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-foreground">Badges earned</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {badges.length > 0 ? (
                  badges.map((badge) => (
                    <span key={badge} className="rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                      {badge}
                    </span>
                  ))
                ) : (
                  <span className="rounded-full border border-border bg-muted px-3 py-1 text-xs text-muted-foreground">
                    No badges yet. Keep contributing!
                  </span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {(error || success || passwordMessage) && (
          <div className={`rounded-xl border px-4 py-3 text-sm shadow-sm ${error ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-emerald-300 bg-emerald-100 text-emerald-900"}`}>
            {error || success || passwordMessage}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <Card className="space-y-1 p-6">
            <CardHeader>
              <CardTitle>Account details</CardTitle>
              <CardDescription>Update your name, phone number and accessibility needs.</CardDescription>
            </CardHeader>

            <CardContent className="space-y-2">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-sm font-medium text-foreground">First name</span>
                  <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" />
                </label>
                <label className="space-y-2">
                  <span className="text-sm font-medium text-foreground">Last name</span>
                  <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" />
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-sm font-medium text-foreground">Email</span>
                <Input value={user?.email || profile?.email || ""} disabled />
              </div>

              <div className="space-y-2">
                <span className="text-sm font-medium text-foreground">Phone</span>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" />
              </div>
              
              <div className="pt-4">
                <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                  <div className="text-sm font-medium text-foreground">Accessibility needs</div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {accessibilityOptions.map((option) => (
                      <label key={option.value} className="flex items-center gap-3 rounded-lg border border-border bg-muted px-3 py-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
                          checked={accessibilityNeeds.includes(option.value)}
                          onChange={() => handleCheckboxChange(option.value)}
                        />
                        <span className="text-sm text-foreground">{option.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex justify-end">
              <Button onClick={handleProfileSave} disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save profile"}
              </Button>
            </CardFooter>
          </Card>

          <Card className="space-y-6 p-6">
            <CardHeader>
              <CardTitle>Profile photo</CardTitle>
              <CardDescription>Upload or remove your avatar so people can recognise you.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-muted p-4 text-center">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar preview" className="h-28 w-28 rounded-full object-cover" />
                ) : (
                  <div className="grid h-28 w-28 place-items-center rounded-full bg-muted/80 text-center text-sm text-muted-foreground">
                    No photo
                  </div>
                )}

                <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted">
                  <span>{avatarFile ? avatarFile.name : "Choose new photo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-3 justify-end">
                <Button onClick={handleAvatarUpload} disabled={savingAvatar || !avatarFile}>
                  {savingAvatar ? "Uploading..." : "Upload photo"}
                </Button>
                <Button variant="destructive" onClick={handleAvatarRemove} disabled={savingAvatar || !profile?.profile?.avatar}>
                  Remove photo
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="space-y-1 p-6">
            <CardHeader>
              <CardTitle>Change password</CardTitle>
              <CardDescription>Update your account password for improved security.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <span className="text-sm font-medium text-foreground">Current password</span>
                <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" />
              </div>
              <div className="space-y-2">
                <span className="text-sm font-medium text-foreground">New password</span>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" />
              </div>
              <div className="space-y-2">
                <span className="text-sm font-medium text-foreground">Confirm new password</span>
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm new password" />
              </div>
              {/*passwordMessage && (
                <p className="text-sm text-muted-foreground">{passwordMessage}</p>
              )*/}
            </CardContent>
            <CardFooter className="justify-end">
              <Button onClick={handlePasswordChange} disabled={changingPassword}>
                {changingPassword ? "Updating..." : "Change password"}
              </Button>
            </CardFooter>
          </Card>

          <Card className="space-y-1 p-6">
            <CardHeader>
              <CardTitle>Two-factor authentication</CardTitle>
              <CardDescription>
                Protect your account with an additional authentication step.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-sm text-foreground">Current status</p>
                <div className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-medium ${is2FAEnabled ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>
                  {is2FAEnabled ? "Enabled" : "Disabled"}
                </div>
              </div>

              {twoFASetup ? (
                <div className="space-y-3 rounded-xl border border-border bg-muted p-4">
                  <div className="text-sm">
                    <p className="font-medium text-foreground">2FA Setup</p>
                    <p className="text-muted-foreground">Scan the QR code below with your authenticator app and enter the 6-digit code.</p>
                  </div>
                  <div className="flex items-center justify-center rounded-xl bg-white p-4 shadow-sm">
                    <img src={twoFASetup.qrCode} alt="2FA QR code" className="h-48 w-48" />
                  </div>
                  <div className="rounded-xl border border-border bg-background p-3 text-sm">
                    <p className="text-muted-foreground">Secret key</p>
                    <p className="mt-1 break-all text-foreground">{twoFASetup.secret}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="block text-sm font-medium text-foreground">Authenticator code</span>
                    <Input value={twoFAToken} onChange={(e) => setTwoFAToken(e.target.value)} placeholder="Enter 6-digit code" />
                  </div>
                  <div className="flex justify-end gap-3">
                    <Button onClick={handleVerify2FA} disabled={twoFALoading}>
                      {twoFALoading ? "Verifying..." : "Verify and enable"}
                    </Button>
                  </div>
                </div>
              ) : is2FAEnabled ? (
                <form onSubmit={handleDisable2FA} className="space-y-4 rounded-xl border border-border bg-muted p-4">
                  <p className="text-sm text-muted-foreground">Enter your current password to turn off two-factor authentication.</p>
                  <div className="space-y-2">
                    <span className="text-sm font-medium text-foreground">Password</span>
                    <Input type="password" value={disablePassword} onChange={(e) => setDisablePassword(e.target.value)} placeholder="Current password" />
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" disabled={disable2FALoading} variant="destructive">
                      {disable2FALoading ? "Disabling..." : "Disable 2FA"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl border border-border bg-muted p-4">
                  <p className="text-sm text-muted-foreground">Enable two-factor authentication to add extra security to your account.</p>
                  <div className="mt-4 flex justify-end">
                    <Button onClick={handleEnable2FA} disabled={twoFALoading}>
                      {twoFALoading ? "Starting..." : "Enable 2FA"}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
};

export default Profile;
