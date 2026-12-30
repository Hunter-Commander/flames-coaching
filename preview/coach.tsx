// The pages of the coach app.
import AuthLayout from "~/app/(auth)/layout";
import SetUp from "~/app/(auth)/set-up/page";
import Privacy from "~/app/privacy/page";
import Terms from "~/app/terms/page";
import SignIn from "~/app/(auth)/sign-in/page";
import SignUp from "~/app/(auth)/sign-up/page";
import DeskLayout from "~/app/(desk)/layout";
import Assign from "~/app/(desk)/assign/page";
import Clients from "~/app/(desk)/clients/page";
import ClientPage from "~/app/(desk)/clients/[id]/page";
import NewClientRoutine from "~/app/(desk)/clients/[id]/routines/new/page";
import EditClientRoutine from "~/app/(desk)/clients/[id]/routines/[routine]/page";
import Notifications from "~/app/(desk)/notifications/page";
import Invite from "~/app/(desk)/invite/page";
import Routines from "~/app/(desk)/plans/page";
import NewRoutine from "~/app/(desk)/plans/new/page";
import EditRoutine from "~/app/(desk)/plans/[id]/page";
import Settings from "~/app/(desk)/settings/page";
import WorkoutPage from "~/app/(desk)/workout/[id]/page";
import Home from "~/app/page";
import NotFound from "~/app/not-found";
import { run } from "./run";

run([
  [/^\/$/, Home, null], [/^\/privacy$/, Privacy, null], [/^\/terms$/, Terms, null], [/^\/sign-in$/, SignIn, AuthLayout], [/^\/sign-up$/, SignUp, AuthLayout], [/^\/set-up$/, SetUp, AuthLayout],
  [/^\/clients$/, Clients, DeskLayout], [/^\/clients\/(?<id>[^/]+)$/, ClientPage, DeskLayout], [/^\/clients\/(?<id>[^/]+)\/routines\/new$/, NewClientRoutine, DeskLayout], [/^\/clients\/(?<id>[^/]+)\/routines\/(?<routine>[^/]+)$/, EditClientRoutine, DeskLayout], [/^\/assign$/, Assign, DeskLayout], [/^\/notifications$/, Notifications, DeskLayout], [/^\/invite$/, Invite, DeskLayout],
  [/^\/plans$/, Routines, DeskLayout], [/^\/plans\/new$/, NewRoutine, DeskLayout], [/^\/plans\/(?<id>[^/]+)$/, EditRoutine, DeskLayout],
  [/^\/workout\/(?<id>[^/]+)$/, WorkoutPage, DeskLayout], [/^\/settings$/, Settings, DeskLayout],
], NotFound);
