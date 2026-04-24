import { Router, type IRouter } from "express";
import healthRouter from "./health";
import pvzRouter from "./pvz";
import tgRouter from "./tg";
import authRouter from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(pvzRouter);
router.use("/tg", tgRouter);

export default router;
