// The pages of Flames Coaching.
import AppLayout from "@/app/(app)/layout";
import AuthLayout from "@/app/(auth)/layout";
import Home from "@/app/page";
import NotFound from "@/app/not-found";
import Privacy from "@/app/privacy/page";
import Terms from "@/app/terms/page";
import SignIn from "@/app/(auth)/sign-in/page";
import SignUp from "@/app/(auth)/sign-up/page";
import Today from "@/app/(app)/today/page";
import Plans from "@/app/(app)/plans/page";
import NewPlan from "@/app/(app)/plans/new/page";
import EditPlan from "@/app/(app)/plans/[id]/page";
import Exercises from "@/app/(app)/exercises/page";
import ExercisePage from "@/app/(app)/exercises/[slug]/page";
import WorkoutPage from "@/app/(app)/workout/[id]/page";
import ViewPlan from "@/app/(app)/plans/[id]/view/page";
import ProgramDay from "@/app/(app)/programs/[id]/day/page";
import Programs from "@/app/(app)/programs/page";
import ProgramPage from "@/app/(app)/programs/[id]/page";
import Progress from "@/app/(app)/progress/page";
import FoodPage from "@/app/(app)/food/page";
import Targets from "@/app/(app)/food/targets/page";
import MealPlanPage from "@/app/(app)/food/plan/page";
import History from "@/app/(app)/history/page";
import CheckInPage from "@/app/(app)/check-in/page";
import RewardsPage from "@/app/(app)/rewards/page";
import Coach from "@/app/(app)/coach/page";
import Join from "@/app/join/[code]/page";
import Welcome from "@/app/welcome/page";
import Settings from "@/app/(app)/settings/page";
import { run } from "./run";

run([
  [/^\/$/, Home, null], [/^\/privacy$/, Privacy, null], [/^\/terms$/, Terms, null], [/^\/sign-in$/, SignIn, AuthLayout], [/^\/sign-up$/, SignUp, AuthLayout],
  [/^\/welcome$/, Welcome, null], [/^\/today$/, Today, AppLayout], [/^\/plans$/, Plans, AppLayout], [/^\/plans\/new$/, NewPlan, AppLayout],
  [/^\/plans\/(?<id>[^/]+)$/, EditPlan, AppLayout], [/^\/exercises$/, Exercises, AppLayout],
  [/^\/exercises\/(?<slug>[^/]+)$/, ExercisePage, AppLayout], [/^\/workout\/(?<id>[^/]+)$/, WorkoutPage, AppLayout],
  [/^\/plans\/(?<id>[^/]+)\/view$/, ViewPlan, AppLayout], [/^\/programs\/(?<id>[^/]+)\/day$/, ProgramDay, AppLayout], [/^\/programs$/, Programs, AppLayout], [/^\/programs\/(?<id>[^/]+)$/, ProgramPage, AppLayout], [/^\/progress$/, Progress, AppLayout],
  [/^\/food$/, FoodPage, AppLayout], [/^\/food\/targets$/, Targets, AppLayout], [/^\/food\/plan$/, MealPlanPage, AppLayout],
  [/^\/check-in$/, CheckInPage, AppLayout], [/^\/rewards$/, RewardsPage, AppLayout], [/^\/coach$/, Coach, AppLayout], [/^\/join\/(?<code>[^/]+)$/, Join, null],
  [/^\/history$/, History, AppLayout], [/^\/settings$/, Settings, AppLayout],
], NotFound);
