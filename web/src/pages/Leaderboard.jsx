import { useEffect, useState } from "react";
import { Award, User, Loader2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@ui/card";
import { Spinner } from "@components/ui/spinner";
import { getLeaderboard } from "@services/userService";

export default function Leaderboard() {
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadLeaderboard = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getLeaderboard(10);
        setLeaderboard(res.data.data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load leaderboard.");
      } finally {
        setLoading(false);
      }
    };
    loadLeaderboard();
  }, []);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-muted px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <Award className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-semibold text-foreground">Leaderboard</h1>
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">
            See the top contributors and their earned accessibility points, levels, and badges.
          </p>
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Top contributors</CardTitle>
            <CardDescription>Sorted by total points earned across accessibility contributions.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex min-h-[280px] items-center justify-center">
                <Spinner />
              </div>
            ) : error ? (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
                {error}
              </div>
            ) : (
              <div className="space-y-4">
                {leaderboard.length === 0 ? (
                  <div className="rounded-xl border border-border bg-background p-6 text-sm text-muted-foreground">
                    No leaderboard entries are available yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {leaderboard.map((user) => (
                      <div key={user.id} className="flex flex-col gap-3 rounded-3xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            {user?.avatar ? (
                              <img src={user.avatar} alt={user.fullName} className="h-12 w-12 rounded-2xl object-cover" />
                            ) : (
                              <User className="h-6 w-6" />
                            )}
                          </div>
                          <div>
                            <p className="text-base font-semibold text-foreground">{user.fullName || 'Anonymous'}</p>
                            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Rank #{user.rank}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                          <span className="rounded-full border border-border bg-muted px-3 py-1">{user.stats?.level || 'Novice'}</span>
                          <span className="rounded-full border border-border bg-muted px-3 py-1">{user.stats?.points ?? 0} pts</span>
                          <span className="rounded-full border border-border bg-muted px-3 py-1">{(user.stats?.badges || []).length} badges</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
