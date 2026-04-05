import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { MessageCircle, Heart, Send, ChevronDown, User, Plus, MessageSquare } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  addCommunityComment,
  addCommunityReply,
  getCommunityFeed,
  likeCommunityPost,
} from "@/services/communityService";
import { useAuth } from "@/context/authContext";

const formatAgo = (date) => {
  if (!date) return "";
  const ms = new Date() - new Date(date);
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

export default function Community() {
  const { isAuthenticated, user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyOpen, setReplyOpen] = useState({});

  const fetchFeed = async () => {
    setLoading(true);
    try {
      const res = await getCommunityFeed();
      setPosts(res.data.data || []);
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not load community feed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, []);

  const setComment = (postId, value) => {
    setCommentDrafts((prev) => ({ ...prev, [postId]: value }));
  };

  const setReply = (commentId, value) => {
    setReplyDrafts((prev) => ({ ...prev, [commentId]: value }));
  };

  const submitLike = async (postId) => {
    if (!isAuthenticated) {
      toast.error("Please log in to like posts.");
      return;
    }

    try {
      await likeCommunityPost(postId);
      await fetchFeed();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not update like status.");
    }
  };

  const submitComment = async (postId) => {
    if (!isAuthenticated) {
      toast.error("Please log in to add a comment.");
      return;
    }

    const text = (commentDrafts[postId] || "").trim();
    if (!text) {
      toast.error("Comment cannot be empty.");
      return;
    }

    try {
      await addCommunityComment(postId, text);
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      toast.success("Comment added.");
      await fetchFeed();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not post comment.");
    }
  };

  const submitReply = async (postId, commentId) => {
    if (!isAuthenticated) {
      toast.error("Please log in to reply.");
      return;
    }

    const text = (replyDrafts[commentId] || "").trim();
    if (!text) {
      toast.error("Reply cannot be empty.");
      return;
    }

    try {
      await addCommunityReply(postId, commentId, text);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: "" }));
      setReplyOpen((prev) => ({ ...prev, [commentId]: false }));
      toast.success("Reply posted.");
      await fetchFeed();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not post reply.");
    }
  };

  const renderUser = (person) => {
    if (!person) return "Anonymous";
    const name = person.firstName || person.name || "Unknown";
    const lastName = person.lastName ? ` ${person.lastName}` : "";
    return `${name}${lastName}`;
  };

  const isLiked = (post) => {
    if (!user) return false;
    if (!post.likes) return false;
    const uid = user._id || user.id;
    return post.likes.some((like) => (like?._id || like || "").toString() === uid.toString());
  };

  const sortedPosts = useMemo(() => {
    return [...posts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [posts]);

  return (
    <>
      <main className="min-h-screen bg-background text-foreground">
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 md:p-7">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-bold">Community Feed</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Stay connected with accessibility updates from people in your area. Like, comment, and reply to conversations.
            </p>
            <p className="text-sm text-muted-foreground">
              {isAuthenticated ? `Signed in as ${renderUser(user)}` : "Login to like posts, comment and reply."}
            </p>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <Spinner className="h-12 w-12 text-primary" />
            </div>
          ) : sortedPosts.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">
              No community posts yet. Be the first to share your accessibility story.
            </div>
          ) : (
            <div className="space-y-5">
              {sortedPosts.map((post) => (
                <Card key={post._id} className="bg-card">
                  <CardHeader>
                    <div>
                      <CardTitle className="text-lg font-bold text-foreground">{post.title || "Untitled post"}</CardTitle>
                      <CardDescription className="text-sm sm:text-base">
                        by {renderUser(post.author)} • {formatAgo(post.createdAt)}
                        {post.place ? ` • ${post.place}` : ""}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2 items-center text-xs text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => submitLike(post._id)}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 transition-colors ${isLiked(post) ? "bg-emerald-100 text-emerald-700" : "bg-muted hover:bg-muted/80"}`}
                      >
                        <Heart className="h-4 w-4" />
                        {post.likes?.length || 0}
                      </button>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-4 w-4" />
                        {post.comments?.length || 0}
                      </span>
                    </div>
                  </CardHeader>

                  {post.images?.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 px-6 pb-4 md:grid-cols-3">
                      {post.images.slice(0, 3).map((src, index) => (
                        <img
                          key={`${post._id}-img-${index}`}
                          src={src}
                          alt={`${post.title} image ${index + 1}`}
                          className="h-40 w-full rounded-lg object-cover"
                        />
                      ))}
                    </div>
                  )}

                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">{post.description || "No description provided."}</p>

                    <div className="mt-4 space-y-3">
                      {(post.comments || []).map((comment) => (
                        <div key={comment._id || `${post._id}-${Math.random()}`} className="rounded-xl border border-border bg-background p-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-foreground">{renderUser(comment.user)}</span>
                            <span className="text-xs text-muted-foreground">{formatAgo(comment.createdAt)}</span>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{comment.content}</p>

                          <div className="mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setReplyOpen((prev) => ({ ...prev, [comment._id]: !prev[comment._id] }))}
                              className="text-xs font-medium text-primary hover:text-primary/80"
                            >
                              Reply
                              <ChevronDown className={`ml-1 h-3 w-3 transition-transform ${replyOpen[comment._id] ? "rotate-180" : ""}`} />
                            </button>
                          </div>

                          {replyOpen[comment._id] && (
                            <div className="mt-2 flex flex-col gap-2">
                              <textarea
                                value={replyDrafts[comment._id] || ""}
                                onChange={(e) => setReply(comment._id, e.target.value)}
                                rows={2}
                                placeholder="Write a reply..."
                                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                              />
                              <div className="flex justify-end">
                                <Button size="sm" onClick={() => submitReply(post._id, comment._id)}>
                                  <Send className="mr-1 h-3.5 w-3.5" /> Reply
                                </Button>
                              </div>
                            </div>
                          )}

                          {(comment.replies || []).length > 0 && (
                            <div className="mt-3 space-y-2 border-l-2 border-muted/40 pl-3">
                              {comment.replies.map((reply) => (
                                <div key={reply._id || `${comment._id}-${Math.random()}`} className="rounded-lg bg-muted/30 p-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-foreground">{renderUser(reply.user)}</span>
                                    <span className="text-[11px] text-muted-foreground">{formatAgo(reply.createdAt)}</span>
                                  </div>
                                  <p className="text-sm text-muted-foreground">{reply.content}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 rounded-xl border border-border bg-muted p-3">
                      <p className="text-xs font-medium text-muted-foreground">Add comment</p>
                      <textarea
                        value={commentDrafts[post._id] || ""}
                        onChange={(e) => setComment(post._id, e.target.value)}
                        rows={2}
                        placeholder={isAuthenticated ? "Share helpful insights..." : "Login to comment..."}
                        disabled={!isAuthenticated}
                        className="mt-2 w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <div className="mt-2 flex justify-end">
                        <Button onClick={() => submitComment(post._id)} disabled={!isAuthenticated}>
                          <Plus className="mr-1 h-3.5 w-3.5" /> Post Comment
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
