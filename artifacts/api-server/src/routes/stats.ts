import { Router, type IRouter } from "express";
import { eq, sql, desc } from "drizzle-orm";
import { db, tasksTable, projectsTable, teamMembersTable, activityTable } from "@workspace/db";
import {
  GetStatsSummaryResponse,
  GetActivityFeedResponse,
  GetTasksByStatusResponse,
  GetTasksOverTimeResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/stats/summary", async (_req, res): Promise<void> => {
  const [taskStats] = await db.select({
    total: sql<number>`count(*)::int`,
    completed: sql<number>`count(*) filter (where status = 'done')::int`,
    inProgress: sql<number>`count(*) filter (where status = 'in_progress')::int`,
  }).from(tasksTable);

  const [projectStats] = await db.select({
    total: sql<number>`count(*)::int`,
    active: sql<number>`count(*) filter (where status = 'active')::int`,
  }).from(projectsTable);

  const [teamStats] = await db.select({
    total: sql<number>`count(*)::int`,
  }).from(teamMembersTable);

  const totalTasks = taskStats?.total ?? 0;
  const completedTasks = taskStats?.completed ?? 0;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const summary = {
    totalTasks,
    completedTasks,
    inProgressTasks: taskStats?.inProgress ?? 0,
    totalProjects: projectStats?.total ?? 0,
    activeProjects: projectStats?.active ?? 0,
    totalTeamMembers: teamStats?.total ?? 0,
    completionRate,
  };

  res.json(GetStatsSummaryResponse.parse(summary));
});

router.get("/stats/activity", async (_req, res): Promise<void> => {
  const activity = await db.select().from(activityTable).orderBy(desc(activityTable.createdAt)).limit(20);
  const serialized = activity.map(a => ({
    ...a,
    createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : a.createdAt,
  }));
  res.json(GetActivityFeedResponse.parse(serialized));
});

router.get("/stats/tasks-by-status", async (_req, res): Promise<void> => {
  const results = await db.select({
    status: tasksTable.status,
    count: sql<number>`count(*)::int`,
  }).from(tasksTable).groupBy(tasksTable.status);

  const statuses = ["todo", "in_progress", "done", "cancelled"];
  const byStatus = statuses.map(status => ({
    status,
    count: results.find(r => r.status === status)?.count ?? 0,
  }));

  res.json(GetTasksByStatusResponse.parse(byStatus));
});

router.get("/stats/tasks-over-time", async (_req, res): Promise<void> => {
  const days: { date: string; completed: number; created: number }[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];

    const [created] = await db.select({
      count: sql<number>`count(*)::int`,
    }).from(tasksTable).where(
      sql`date(${tasksTable.createdAt}) = ${dateStr}::date`
    );

    const [completed] = await db.select({
      count: sql<number>`count(*)::int`,
    }).from(tasksTable).where(
      sql`date(${tasksTable.updatedAt}) = ${dateStr}::date and ${tasksTable.status} = 'done'`
    );

    days.push({
      date: dateStr,
      created: created?.count ?? 0,
      completed: completed?.count ?? 0,
    });
  }

  res.json(GetTasksOverTimeResponse.parse(days));
});

export default router;
