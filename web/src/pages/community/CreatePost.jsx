import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { X, FileText, ImagePlus, Link2, BarChart3, Plus, Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/authContext";
import { analyzeCommunityPost, createCommunityPost } from "@/services/communityService";

const tabItems = [
  {
    key: "Text",
    title: "Text",
    description: "Title and body text.",
    icon: FileText,
  },
  {
    key: "Images & Videos",
    title: "Images & Videos",
    description: "Upload image or video files.",
    icon: ImagePlus,
  },
  {
    key: "Link",
    title: "Link",
    description: "Share a link with a title.",
    icon: Link2,
  },
  {
    key: "Poll",
    title: "Poll",
    description: "Create a quick poll with options.",
    icon: BarChart3,
  },
];

const createDescription = ({ activeTab, bodyText, linkUrl, pollQuestion, pollOptions, mediaFiles }) => {
  switch (activeTab) {
    case "Text":
      return bodyText.trim() || "";
    case "Images & Videos":
      return bodyText.trim() || "";
    case "Link": {
      const link = linkUrl.trim() ? `Link: ${linkUrl.trim()}` : "";
      return bodyText.trim() ? `${link}\n${bodyText.trim()}` : link;
    }
    case "Poll": {
      const options = pollOptions.filter((option) => option.trim()).map((option) => option.trim());
      return pollQuestion.trim()
        ? `${pollQuestion.trim()}\n${options.map((option, index) => `${index + 1}. ${option}`).join("\n")}`
        : "";
    }
    default:
      return "";
  }
};

const DRAFT_KEY = "communityPostDraft";

export default function CreatePost({ open, onClose, onPostCreated }) {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState("Text");
  const [title, setTitle] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [mediaFiles, setMediaFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    if (!open) return;

    const draft = localStorage.getItem(DRAFT_KEY);
    if (!draft) return;

    try {
      const parsed = JSON.parse(draft);
      setActiveTab(parsed.activeTab || "Text");
      setTitle(parsed.title || "");
      setBodyText(parsed.bodyText || "");
      setLinkUrl(parsed.linkUrl || "");
      setPollQuestion(parsed.pollQuestion || "");
      setPollOptions(parsed.pollOptions?.length ? parsed.pollOptions : ["", ""]);
    } catch {
      // ignore invalid draft data
    }
  }, [open]);

  useEffect(() => {
    return () => {
      mediaFiles.forEach((fileItem) => URL.revokeObjectURL(fileItem.preview));
    };
  }, [mediaFiles]);

  const resetForm = () => {
    setActiveTab("Text");
    setTitle("");
    setBodyText("");
    setLinkUrl("");
    setPollQuestion("");
    setPollOptions(["", ""]);
    setMediaFiles([]);
    setAnalysisResult(null);
    setAnalyzing(false);
  };

  const closeModal = () => {
    resetForm();
    onClose();
  };

  const handleDraftSave = () => {
    const draft = {
      activeTab,
      title,
      bodyText,
      linkUrl,
      pollQuestion,
      pollOptions,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    toast.success("Draft saved.");
    onClose();
  };

  const handleFilesChange = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const nextFiles = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));

    mediaFiles.forEach((item) => URL.revokeObjectURL(item.preview));
    setMediaFiles(nextFiles);
    event.target.value = null;
  };

  const handleRemoveFile = (index) => {
    setMediaFiles((prev) => {
      const next = [...prev];
      URL.revokeObjectURL(next[index].preview);
      next.splice(index, 1);
      return next;
    });
  };

  const handlePollOptionChange = (index, value) => {
    setPollOptions((prev) => prev.map((option, idx) => (idx === index ? value : option)));
  };

  const addPollOption = () => {
    if (pollOptions.length >= 6) return;
    setPollOptions((prev) => [...prev, ""]);
  };

  const removePollOption = (index) => {
    if (pollOptions.length <= 2) return;
    setPollOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  useEffect(() => {
    setAnalysisResult(null);
  }, [activeTab, title, bodyText, linkUrl, pollQuestion, pollOptions, mediaFiles]);

  const canSubmit = useMemo(() => {
    if (!title.trim()) return false;
    if (activeTab === "Text") return bodyText.trim().length > 0;
    if (activeTab === "Images & Videos") return mediaFiles.length > 0;
    if (activeTab === "Link") return linkUrl.trim().length > 0;
    if (activeTab === "Poll") {
      const filledOptions = pollOptions.filter((option) => option.trim());
      return pollQuestion.trim().length > 0 && filledOptions.length >= 2;
    }
    return false;
  }, [activeTab, title, bodyText, linkUrl, pollQuestion, pollOptions, mediaFiles]);

  const handleReview = async () => {
    if (!isAuthenticated) {
      toast.error("Please sign in before reviewing your post.");
      return;
    }

    if (!canSubmit) {
      toast.error("Please fill in all required fields before reviewing.");
      return;
    }

    const payload = {
      title: title.trim(),
      description: createDescription({ activeTab, bodyText, linkUrl, pollQuestion, pollOptions, mediaFiles }),
      postType: activeTab,
      linkUrl: linkUrl.trim(),
      bodyText: bodyText.trim(),
      pollQuestion: pollQuestion.trim(),
      pollOptions: pollOptions.filter((option) => option.trim()).map((option) => option.trim()),
    };

    setAnalyzing(true);
    setAnalysisResult(null);
    try {
      const response = await analyzeCommunityPost(payload);
      setAnalysisResult(response.data.data);
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Unable to analyze post. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      toast.error("Please sign in before posting.");
      return;
    }

    if (!canSubmit) {
      toast.error("Please fill in all required fields before posting.");
      return;
    }

    if (!analysisResult) {
      toast.error("Review the post first before confirming creation.");
      return;
    }

    if (!analysisResult.isSuitable) {
      toast.error("This post is not suitable for the accessibility community. Please update your content.");
      return;
    }

    const description = createDescription({ activeTab, bodyText, linkUrl, pollQuestion, pollOptions, mediaFiles });
    const requestPayload = new FormData();
    requestPayload.append('title', title.trim());
    requestPayload.append('description', description);
    requestPayload.append('postType', activeTab);

    if (activeTab === "Poll") {
      requestPayload.append('pollQuestion', pollQuestion.trim());
      requestPayload.append('pollOptions', JSON.stringify(pollOptions.filter((option) => option.trim()).map((option) => option.trim())));
    }

    if (activeTab === "Images & Videos") {
      mediaFiles.forEach((item) => requestPayload.append('mediaFiles', item.file));
    }

    if (activeTab === "Link" && linkUrl.trim()) {
      requestPayload.append('linkUrl', linkUrl.trim());
    }

    if (activeTab === "Link" && bodyText.trim()) {
      requestPayload.append('bodyText', bodyText.trim());
    }

    setSubmitting(true);
    try {
      await createCommunityPost(requestPayload);
      toast.success("Post created successfully.");
      localStorage.removeItem(DRAFT_KEY);
      resetForm();
      if (onPostCreated) {
        await onPostCreated();
      }
      onClose();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Unable to create community post.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 py-6 backdrop-blur-sm">
      <div className="relative mx-auto flex max-h-[calc(100vh-3rem)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <p className="text-lg font-semibold text-foreground">Create Post</p>
            <p className="text-sm text-muted-foreground">Choose a post type and share your accessibility experience.</p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="Close create post"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {tabItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`rounded-2xl border px-4 py-4 text-left transition ${active ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background text-muted-foreground hover:border-primary/70 hover:text-foreground"}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-muted text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-semibold text-foreground">{item.title}</p>
                      <p className="text-sm leading-5 text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-5 rounded-3xl border border-border bg-background p-5">
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-foreground">Title</label>
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Post title"
                />
              </div>

              {activeTab === "Text" && (
                <div>
                  <label className="mb-2 block text-sm font-medium text-foreground">Body Text</label>
                  <textarea
                    rows={6}
                    value={bodyText}
                    onChange={(event) => setBodyText(event.target.value)}
                    placeholder="Write your post here..."
                    className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              )}

              {activeTab === "Images & Videos" && (
                <div className="space-y-4">
                  <label className="mb-2 block text-sm font-medium text-foreground">Upload Images or Videos</label>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={handleFilesChange}
                    className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground file:mr-4 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:text-primary-foreground focus:outline-none"
                  />
                  {mediaFiles.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {mediaFiles.map((item, index) => (
                        <div key={item.file.name + index} className="group relative overflow-hidden rounded-3xl border border-border bg-muted">
                          <div className="relative h-40 overflow-hidden bg-black/5">
                            {item.file.type.startsWith("image/") ? (
                              <img
                                src={item.preview}
                                alt={item.file.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <video
                                src={item.preview}
                                className="h-full w-full object-cover"
                                controls
                              />
                            )}
                          </div>
                          <div className="absolute right-2 top-2">
                            <button
                              type="button"
                              onClick={() => handleRemoveFile(index)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition hover:bg-destructive/10"
                              aria-label="Remove file"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="p-3 text-xs text-muted-foreground">{item.file.name}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Select one or more image/video files to include with this post.</p>
                  )}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Description</label>
                    <textarea
                      rows={4}
                      value={bodyText}
                      onChange={(event) => setBodyText(event.target.value)}
                      placeholder="Describe the images or videos you're sharing..."
                      className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>
              )}

              {activeTab === "Link" && (
                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Link URL</label>
                    <Input
                      type="url"
                      value={linkUrl}
                      onChange={(event) => setLinkUrl(event.target.value)}
                      placeholder="https://example.com"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Optional body text</label>
                    <textarea
                      rows={4}
                      value={bodyText}
                      onChange={(event) => setBodyText(event.target.value)}
                      placeholder="Describe the link or why you're sharing it..."
                      className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>
              )}

              {activeTab === "Poll" && (
                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Poll Question</label>
                    <textarea
                      rows={3}
                      value={pollQuestion}
                      onChange={(event) => setPollQuestion(event.target.value)}
                      placeholder="Ask the community a question..."
                      className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="mb-2 block text-sm font-medium text-foreground">Answer options</label>
                    {pollOptions.map((option, index) => (
                      <div key={index} className="flex items-center gap-3">
                        <Input
                          value={option}
                          onChange={(event) => handlePollOptionChange(index, event.target.value)}
                          placeholder={`Option ${index + 1}`}
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removePollOption(index)}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-border bg-background text-muted-foreground transition hover:border-destructive hover:text-destructive"
                            aria-label={`Remove option ${index + 1}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    <div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addPollOption}
                      >
                        <Plus className="h-4 w-4" /> Add option
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          </div>

          {analysisResult ? (
            <div className={`rounded-3xl border p-4 ${analysisResult.isSuitable ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
              <div className="flex items-start gap-3">
                {analysisResult.isSuitable ? (
                  <CheckCircle2 className="mt-1 h-5 w-5" />
                ) : (
                  <AlertTriangle className="mt-1 h-5 w-5" />
                )}
                <div>
                  <p className="font-semibold">{analysisResult.isSuitable ? 'Post approved for accessibility community' : 'Post not suitable for this community'}</p>
                  <p className="mt-1 text-sm text-inherit">{analysisResult.reason}</p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="sticky bottom-0 z-10 border-t border-border bg-card px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-muted-foreground">
              {isAuthenticated
                ? "Save a draft to continue later or publish your post now."
                : "Login to publish a post. You can still save a draft locally."}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={handleDraftSave}
                disabled={submitting}
              >
                Save Draft
              </Button>
              <Button
                type="button"
                onClick={handleReview}
                disabled={analyzing || submitting || !canSubmit || !isAuthenticated}
              >
                {analyzing ? "Analyzing..." : "Review post"}
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || !analysisResult?.isSuitable || !isAuthenticated}
              >
                {submitting ? "Posting..." : "Confirm Create Post"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
