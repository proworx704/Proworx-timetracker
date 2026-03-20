import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { LogOut, Trash2, Building2, Save, Upload, X, ImageIcon } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { useOrg } from "@/contexts/OrgContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function SettingsPage() {
  const user = useQuery(api.auth.currentUser);
  const { signOut } = useAuthActions();
  const deleteAccount = useMutation(api.users.deleteAccount);
  const updateOrgName = useMutation(api.organizations.updateOrgName);
  const generateUploadUrl = useMutation(api.organizations.generateLogoUploadUrl);
  const saveLogo = useMutation(api.organizations.saveOrgLogo);
  const removeLogo = useMutation(api.organizations.removeOrgLogo);
  const { membership } = useOrg();

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [orgNameInput, setOrgNameInput] = useState("");
  const [orgNameLoaded, setOrgNameLoaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (membership?.orgName && !orgNameLoaded) {
      setOrgNameInput(membership.orgName);
      setOrgNameLoaded(true);
    }
  }, [membership, orgNameLoaded]);

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount();
      await signOut();
      toast.success("Account deleted");
    } catch {
      toast.error("Failed to delete account");
    }
  };

  const handleUpdateOrgName = async () => {
    if (!orgNameInput.trim()) {
      toast.error("Business name cannot be empty");
      return;
    }
    try {
      await updateOrgName({ name: orgNameInput.trim() });
      toast.success("Business name updated");
    } catch {
      toast.error("Failed to update business name");
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }

    setUploading(true);
    try {
      const uploadUrl = await generateUploadUrl();
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const { storageId } = await res.json();
      await saveLogo({ storageId });
      toast.success("Logo uploaded!");
    } catch {
      toast.error("Failed to upload logo");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveLogo = async () => {
    try {
      await removeLogo();
      toast.success("Logo removed");
    } catch {
      toast.error("Failed to remove logo");
    }
  };

  const isAdmin = membership?.role === "admin";

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your account</p>
      </div>

      {/* Organization Info */}
      {membership && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Organization
            </CardTitle>
            <CardDescription>
              {isAdmin
                ? "Manage your business settings"
                : "Your organization details"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant={isAdmin ? "default" : "secondary"}>
                {isAdmin ? "Admin" : "Worker"}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {isAdmin ? "Full access to all features" : "Can log hours and view pay"}
              </span>
            </div>
            {isAdmin ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="orgName">Business Name</Label>
                  <div className="flex gap-2">
                    <Input
                      id="orgName"
                      value={orgNameInput}
                      onChange={(e) => setOrgNameInput(e.target.value)}
                      placeholder="Your business name"
                    />
                    <Button
                      onClick={handleUpdateOrgName}
                      disabled={orgNameInput === membership.orgName}
                    >
                      <Save className="h-4 w-4 mr-1" />
                      Save
                    </Button>
                  </div>
                </div>

                {/* Logo Upload */}
                <div className="space-y-2">
                  <Label>Business Logo</Label>
                  <div className="flex items-center gap-4">
                    {membership.logoUrl ? (
                      <div className="relative">
                        <img
                          src={membership.logoUrl}
                          alt="Business logo"
                          className="size-16 rounded-lg object-cover border"
                        />
                        <button
                          onClick={handleRemoveLogo}
                          className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-destructive text-white flex items-center justify-center hover:bg-destructive/80"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="size-16 rounded-lg border-2 border-dashed flex items-center justify-center text-muted-foreground">
                        <ImageIcon className="size-6" />
                      </div>
                    )}
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                      >
                        <Upload className="h-4 w-4 mr-1" />
                        {uploading ? "Uploading..." : membership.logoUrl ? "Change Logo" : "Upload Logo"}
                      </Button>
                      <p className="text-xs text-muted-foreground mt-1">
                        PNG, JPG up to 5MB. Shown in sidebar.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  Business
                </label>
                <p>{membership.orgName}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Account Info */}
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Your account information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-muted-foreground">
              Name
            </label>
            <p>{user?.name ?? "—"}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">
              Email
            </label>
            <p>{user?.email ?? "—"}</p>
          </div>
          <Button variant="outline" onClick={() => signOut()}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
          <CardDescription>
            Permanently delete your account and all data
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            onClick={() => setShowDeleteDialog(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Account
          </Button>
        </CardContent>
      </Card>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Account?</DialogTitle>
            <DialogDescription>
              This will permanently delete your account
              {isAdmin && ", all workers, time entries, and payout records"}.
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteAccount}>
              Delete Everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
